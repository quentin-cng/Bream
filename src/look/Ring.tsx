import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useCalm, useGlide } from './calm';
import { C, gradient } from './theme';

const NOT_YET = 0.97; // it looks full only when it is

/** A ring that fills. */
export function Ring({ share, size = 24, thick = 4, colour = C.green, ground = '#dfe5dd' }: { share: number; size?: number; thick?: number; colour?: string; ground?: string }) {
  const calm = useCalm();
  const r = (size - thick) / 2;
  const round = 2 * Math.PI * r;
  const at = useGlide(share >= 1 ? 1 : Math.max(0, Math.min(NOT_YET, 1 - 2.5 / round, share)), calm ? 0 : 700);
  const cap = at < 1 ? thick / 2 : 0; // the round ends are part of the share
  return (
    <Svg width={size} height={size} accessible={false} style={styles.ring}>
      <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={ground} strokeWidth={thick} />
      {at > 0.001 && (
        <Circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colour} strokeWidth={thick} strokeLinecap="round"
          strokeDasharray={[Math.max(0.01, at * round - 2 * cap), round]} transform={`rotate(${(360 * cap) / round - 90} ${size / 2} ${size / 2})`}
        />
      )}
    </Svg>
  );
}

/** A bar that fills. */
export function Track({ share, high = 10, colour }: { share: number; high?: number; colour?: string }) {
  const calm = useCalm();
  const to = share >= 1 ? 1 : Math.max(0, Math.min(NOT_YET, share));
  const at = useRef(new Animated.Value(to)).current;
  useEffect(() => {
    Animated.timing(at, { toValue: to, duration: calm ? 0 : 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [at, to, calm]);
  const width = at.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View style={[styles.track, { height: high, borderRadius: high / 2 }]}>
      {to > 0 && <Animated.View style={[{ width, minWidth: high, height: high, borderRadius: high / 2, backgroundColor: colour ?? C.green }, !colour && styles.green]} />}
    </View>
  );
}

const slow = (t: number) => t * t * (3 - 2 * t); // slow at both ends, as the island paints

/** A bar in two tones: what was there, pale, and what has just come, which grows to `share` after `wait`, within `ms`. */
export function Gain({ was, share, wait, ms, high = 10 }: { was: number; share: number; wait: number; ms: number; high?: number }) {
  const calm = useCalm();
  const full = (of: number) => `${(of >= 1 ? 1 : Math.max(0, Math.min(NOT_YET, of))) * 100}%` as const;
  const come = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const coming = Animated.timing(come, { toValue: 1, delay: calm ? 0 : wait, duration: calm ? 0 : ms, easing: slow, useNativeDriver: false });
    coming.start();
    return () => coming.stop();
  }, [come, calm, wait, ms]);
  const bar = { minWidth: high, height: high, borderRadius: high / 2 };
  return (
    <View style={[styles.track, { height: high, borderRadius: high / 2 }]}>
      {share > 0 && <Animated.View style={[bar, { width: come.interpolate({ inputRange: [0, 1], outputRange: [full(was), full(share)] }), backgroundColor: C.green }]} />}
      {was > 0 && <View style={[bar, styles.was, { width: full(was) }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  was: { position: 'absolute', left: 0, top: 0, backgroundColor: '#a3d3af' },
  ring: { flexShrink: 0 },
  track: { alignSelf: 'stretch', backgroundColor: '#e6ebe4', overflow: 'hidden' },
  green: gradient(`linear-gradient(90deg, ${C.leaf}, ${C.green})`),
});
