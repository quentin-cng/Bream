import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useCalm } from './calm';
import { Press } from './Press';
import { Badge, Sign, type IconName } from './Sign';
import { T } from './T';
import { C, ROUND } from './theme';

/** A quiet ground for what belongs together. With onPress all of it leads on. */
export function Card({ children, onPress, label, style }: { children: ReactNode; onPress?(): void; label?: string; style?: StyleProp<ViewStyle> }) {
  if (!onPress) return <View style={[styles.card, style]}>{children}</View>;
  return <Press onPress={onPress} accessibilityLabel={label} style={[styles.card, style]}>{children}</Press>;
}

/** Rows on one card, a thin line between them. */
export function Rows({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.rows, style]}>{children}</View>;
}

/** A row: what it is, and its value or its own control at the end. The first one of a card has no line over it. */
export function Row({ icon, colour = C.soft, name, about, value, onPress, first, children, bold }: {
  icon?: IconName; colour?: string; name: string; about?: string; value?: string; onPress?(): void; first?: boolean; children?: ReactNode; bold?: boolean;
}) {
  const inside = (
    <>
      {icon && <Badge of={icon} colour="#ffffff" ground={colour} bold={bold} />}
      <View style={styles.words}>
        <T>{name}</T>
        {about ? <T as="small" soft>{about}</T> : null}
      </View>
      {value !== undefined && <T soft numberOfLines={1} style={styles.value}>{value}</T>}
      {children}
      {onPress && <Sign of="caret-right" size={14} colour={C.ghost} bold />}
    </>
  );
  if (!onPress) return <View style={[styles.row, !first && styles.line]}>{inside}</View>;
  return <Press onPress={onPress} accessibilityLabel={[name, value, about].filter(Boolean).join(', ')} style={[styles.row, !first && styles.line]}>{inside}</Press>;
}

// On Android one may touch the words beside a switch as well: all of its row, never more than the row.
const AROUND = Platform.OS === 'android' ? { left: 400, right: 16, top: 13, bottom: 13 } : 9;

/** On or off. */
export function Switch({ on, onChange, label, disabled }: { on: boolean; onChange(on: boolean): void; label: string; disabled?: boolean }) {
  const calm = useCalm();
  const at = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => { Animated.timing(at, { toValue: on ? 1 : 0, duration: calm ? 0 : 160, useNativeDriver: false }).start(); }, [at, on, calm]);
  return (
    <Press knock="tick" accessibilityRole="switch" accessibilityLabel={label} aria-checked={on} disabled={disabled} hitSlop={AROUND} onPress={() => onChange(!on)} style={disabled && styles.off}>
      <Animated.View style={[styles.track, { backgroundColor: at.interpolate({ inputRange: [0, 1], outputRange: ['#d3d9d1', C.green] }) }]}>
        <Animated.View style={[styles.knob, { transform: [{ translateX: at.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }) }] }]} />
      </Animated.View>
    </Press>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: ROUND, padding: 16 },
  rows: { backgroundColor: C.card, borderRadius: ROUND, paddingHorizontal: 16, paddingVertical: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 9 },
  line: { borderTopWidth: 1, borderColor: C.line },
  words: { flex: 1, minWidth: 0 },
  value: { flexShrink: 0, maxWidth: '55%' },
  track: { width: 50, height: 30, borderRadius: 15, padding: 2 },
  knob: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#ffffff', boxShadow: '0px 1px 3px rgba(20, 40, 30, 0.25)' },
  off: { opacity: 0.45 },
});
