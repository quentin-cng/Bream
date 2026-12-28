import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Line } from 'react-native-svg';

import { useCalm } from '../../look/calm';
import { T } from '../../look/T';
import { C, FONT } from '../../look/theme';
import { steps } from '../../numbers';
import { linesOf } from '../../rules/range';
import { feel } from '../../shell/feel';
import { words } from '../../words';

/** One bar: what it is worth, the goal a line shows over it, its colour, what stands under it, and its sentence for whoever cannot see it. */
export type Col = { key: string; value: number | null; goal: number | null; colour: string; under: string; now: boolean; future: boolean; says: string };

const HIGH = 168; // of a full bar
const AIR = 8; // over it
const UNDER = 24; // the letters
const STUB = 4;
const ASIDE = 48; // beside the bars, for the number of the goal: no bar can run into it

// In a browser a finger that goes up or down is the page's, also when it begins here; on a phone the list sees to that itself.
const SIDEWAYS = (Platform.OS === 'web' ? { touchAction: 'pan-y' } : null) as ViewStyle | null;

/**
 * The bars. A finger on one picks it, again lets it go; drawn across it picks as it goes. The line of the goal is as high as it was on each
 * day, and only over the days that had one; beside it stands the newest.
 */
export function Chart({ cols, chosen, onChoose }: { cols: Col[]; chosen: string | null; onChoose(key: string | null): void }) {
  const calm = useCalm();
  const grown = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(grown, { toValue: 1, duration: calm ? 0 : 350, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [grown, calm]);

  const row = useRef<View>(null);
  const spot = useRef({ left: 0, width: 0 });
  const drawn = useRef(0); // when a finger that was drawn across was lifted: that was no touch of one bar
  const now = useRef({ cols, chosen, onChoose });
  useEffect(() => { now.current = { cols, chosen, onChoose }; });
  const measure = () => row.current?.measureInWindow((left, _, width) => { spot.current = { left, width }; });
  // Of one width in whole points: a share of a thin column comes out a point wider here and narrower there.
  const [wide, setWide] = useState(0);
  const thick = wide ? Math.min(34, Math.floor((wide / cols.length) * 0.72)) : 0;

  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, { dx, dy }) => Math.abs(dx) > 6 && Math.abs(dx) > 1.5 * Math.abs(dy),
    onPanResponderGrant: () => { measure(); },
    onPanResponderMove: (_, { moveX }) => {
      const { cols: all, chosen: held, onChoose: choose } = now.current;
      const { left, width } = spot.current;
      if (!width) return;
      const col = all[Math.max(0, Math.min(all.length - 1, Math.floor(((moveX - left) / width) * all.length)))];
      if (col.future || col.key === held) return;
      feel('tick');
      choose(col.key);
    },
    onPanResponderRelease: () => { drawn.current = Date.now(); },
    onPanResponderTerminationRequest: () => false,
  }), []);

  const lines = linesOf(cols.map((col) => col.goal));
  const goal = lines.length ? lines[lines.length - 1].steps : null;
  const top = Math.max(1, ...lines.map((one) => one.steps), ...cols.map((col) => col.value ?? 0));
  const height = (value: number) => Math.max(STUB, Math.round((value / top) * HIGH));
  const high = (of: number) => UNDER + Math.round((of / top) * HIGH);
  const scaleY = grown.interpolate({ inputRange: [0, 1], outputRange: [0.02, 1] });
  return (
    <View {...pan.panHandlers} style={[styles.chart, SIDEWAYS]}>
      {goal !== null && (
        <>
          <View pointerEvents="none" style={styles.lines}>
            {lines.map((one) => (
              <View key={one.from} style={[styles.line, { bottom: high(one.steps) - 1, left: `${(100 * one.from) / cols.length}%`, width: `${(100 * (one.to - one.from + 1)) / cols.length}%` }]}>
                <Svg width="100%" height={2} accessible={false}>
                  <Line x1="0" y1="1" x2="100%" y2="1" stroke="#bfd9c6" strokeWidth={2} strokeDasharray={[6, 5]} />
                </Svg>
              </View>
            ))}
          </View>
          <View accessible accessibilityLabel={words.progress.line(steps(goal))} style={[styles.number, { bottom: high(goal) - 8 }]}>
            <T as="tiny" numberOfLines={1} maxFontSizeMultiplier={1.1} style={styles.goal}>{steps(goal)}</T>
          </View>
        </>
      )}
      <View ref={row} onLayout={({ nativeEvent }) => { setWide(nativeEvent.layout.width); measure(); }} style={[styles.row, goal !== null && { marginRight: ASIDE }]}>
        {cols.map((col) => {
          const on = col.key === chosen;
          const seen = col.value !== null && col.value > 0;
          const inside = (
            <>
              <Animated.View
                style={[
                  styles.bar,
                  thick > 0 && { width: thick },
                  { height: seen ? height(col.value!) : STUB, backgroundColor: seen ? col.colour : '#eceFea', transform: [{ scaleY }] },
                  chosen !== null && !on && seen && styles.pale,
                ]}
              />
              <View style={styles.under}>
                <T as="tiny" maxFontSizeMultiplier={1.1} style={[styles.letter, (on || (col.now && chosen === null)) && styles.dark]}>{col.under}</T>
              </View>
            </>
          );
          if (col.future) return <View key={col.key} accessible accessibilityLabel={col.says} style={styles.col}>{inside}</View>;
          return (
            <Pressable
              key={col.key} accessibilityRole="button" accessibilityLabel={col.says} aria-selected={on}
              onPress={() => {
                if (Date.now() - drawn.current < 200) return;
                feel('tick');
                onChoose(on ? null : col.key);
              }}
              style={styles.col}
            >
              {inside}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { height: AIR + HIGH + UNDER, marginTop: 6 },
  row: { flex: 1, flexDirection: 'row', alignItems: 'stretch' },
  col: { flex: 1, minWidth: 0, justifyContent: 'flex-end', alignItems: 'center' },
  bar: { width: '72%', maxWidth: 34, borderRadius: 10, transformOrigin: 'bottom' },
  pale: { opacity: 0.35 },
  under: { alignSelf: 'stretch', height: UNDER },
  // Wider than its bar where the bars are thin: it hangs under the middle of it.
  letter: { position: 'absolute', left: '50%', marginLeft: -18, width: 36, top: 6, textAlign: 'center', fontFamily: FONT.strong, color: C.faint },
  dark: { color: C.ink },
  lines: { position: 'absolute', left: 0, right: ASIDE, top: 0, bottom: 0 },
  line: { position: 'absolute', height: 2 },
  number: { position: 'absolute', right: 0, width: ASIDE - 4, alignItems: 'flex-end' },
  goal: { fontFamily: FONT.strong, color: C.steps.words },
});
