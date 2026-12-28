import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, Platform, StyleSheet, View } from 'react-native';

import { useCalm } from '../look/calm';
import { C } from '../look/theme';
import { shell } from './state';

type Entry = { key: number; page: ReactNode };

/** The pages over the places: each comes in from the right and goes out there. On an iPhone a finger from the left edge pulls one away. */
export function Stack({ pages, width }: { pages: Entry[]; width: number }) {
  const [all, setAll] = useState(pages); // those that are leaving too
  const missing = pages.filter(({ key }) => !all.some((one) => one.key === key));
  if (missing.length) setAll([...all, ...missing]);
  return all.map(({ key, page }) => {
    const here = pages.some((one) => one.key === key);
    return (
      <One key={key} width={width} here={here} top={pages[pages.length - 1]?.key === key} onGone={() => setAll((now) => now.filter((one) => one.key !== key))}>
        {page}
      </One>
    );
  });
}

function One({ width, here, top, onGone, children }: { width: number; here: boolean; top: boolean; onGone(): void; children: ReactNode }) {
  const calm = useCalm();
  const out = useRef(new Animated.Value(1)).current; // 1: at the right, out of the phone
  const gone = useRef(onGone);
  useEffect(() => { gone.current = onGone; });

  useEffect(() => {
    const moving = Animated.timing(out, { toValue: here ? 0 : 1, duration: calm ? 0 : here ? 340 : 250, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    moving.start(({ finished }) => { if (finished && !here) gone.current(); });
    return () => moving.stop();
  }, [here, calm, out]);

  const pull = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) => dx > 8 && dx > 2 * Math.abs(dy),
    onPanResponderMove: (_, { dx }) => out.setValue(Math.max(0, Math.min(1, dx / width))),
    onPanResponderRelease: (_, { dx, vx }) => {
      if (dx > width * 0.35 || vx > 0.6) shell.close();
      else Animated.timing(out, { toValue: 0, duration: 180, useNativeDriver: true }).start();
    },
    onPanResponderTerminate: () => { Animated.timing(out, { toValue: 0, duration: 180, useNativeDriver: true }).start(); },
  }), [out, width]);

  return (
    <Animated.View
      pointerEvents={here ? 'auto' : 'none'}
      accessibilityElementsHidden={!top}
      importantForAccessibility={top ? 'auto' : 'no-hide-descendants'}
      style={[StyleSheet.absoluteFill, styles.page, { transform: [{ translateX: out.interpolate({ inputRange: [0, 1], outputRange: [0, width + 20] }) }] }]}
    >
      {children}
      {Platform.OS === 'ios' && <View {...pull.panHandlers} style={styles.edge} />}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  page: { backgroundColor: C.page, boxShadow: '0px 0px 24px rgba(20, 40, 50, 0.14)' },
  edge: { position: 'absolute', left: 0, top: 110, bottom: 0, width: 20 },
});
