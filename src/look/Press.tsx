import { useRef, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { feel, type Knock } from '../shell/feel';
import { settling } from './settle';
import { Sign, type IconName } from './Sign';
import { T } from './T';
import { C, FONT, LIFT, gradient } from './theme';

/** Whatever can be touched: it knocks softly and gives way a little. */
export function Press({ onPress, knock = 'light', style, ...rest }: Omit<PressableProps, 'style' | 'onPress'> & {
  onPress(): void; knock?: Knock | null; style?: StyleProp<ViewStyle>;
}) {
  const early = useRef<boolean | null>(null); // whether the touch is still meant for the screen before; null: none has begun here
  // A browser is told what is chosen by names of its own.
  const { checked, selected, disabled } = (Platform.OS === 'web' && rest.accessibilityState) || {};
  return (
    <Pressable
      accessibilityRole="button"
      aria-checked={checked} aria-selected={selected} aria-disabled={disabled ?? undefined}
      {...rest}
      onPressIn={(event) => { early.current = settling(event.nativeEvent); rest.onPressIn?.(event); }}
      onPress={(event) => {
        // A browser may give a click to what has come under the finger since it went down, and which never saw it begin.
        const meant = !(early.current ?? settling(event?.nativeEvent ?? {}));
        early.current = null;
        if (!meant) return;
        if (knock) feel(knock);
        onPress();
      }}
      style={({ pressed }) => [style, pressed && styles.pressed]}
    />
  );
}

type Button = { children: string; icon?: IconName; bold?: boolean; onPress(): void; disabled?: boolean; label?: string; style?: StyleProp<ViewStyle> };

/** The one thing to do on a screen. */
export function Go({ children, icon, bold, onPress, disabled, label, style }: Button) {
  return (
    <Press accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[styles.go, disabled && styles.off, style]}>
      {icon && <Sign of={icon} size={24} colour="#ffffff" bold={bold} />}
      <T as="h3" centre maxFontSizeMultiplier={1.3} style={styles.word}>{children}</T>
    </Press>
  );
}

/** The other way. gone: it takes something away. */
export function Quiet({ children, icon, bold, onPress, disabled, label, style, gone }: Button & { gone?: boolean }) {
  const colour = gone ? C.danger : C.ink;
  return (
    <Press accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[styles.quiet, disabled && styles.off, style]}>
      {icon && <Sign of={icon} size={21} colour={colour} bold={bold} />}
      <T as="h3" centre maxFontSizeMultiplier={1.3} colour={colour} style={styles.fits}>{children}</T>
    </Press>
  );
}

/** A round one with a sign alone. floats: it lies over the island. */
export function Round({ icon, label, onPress, size = 44, floats, filled, disabled }: { icon: IconName; label: string; onPress(): void; size?: number; floats?: boolean; filled?: boolean; disabled?: boolean }) {
  return (
    <Press
      accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} hitSlop={Math.max(0, (48 - size) / 2)} onPress={onPress}
      style={[styles.round, { width: size, height: size, borderRadius: size / 2 }, floats && styles.floats, disabled && styles.off]}
    >
      <Sign of={icon} size={Math.round(size * 0.46)} bold={!filled} />
    </Press>
  );
}

/** Words that lead on, at the end of a heading. */
export function More({ children, onPress, label }: { children: string; onPress(): void; label?: string }) {
  return (
    <Press accessibilityLabel={label} hitSlop={12} onPress={onPress} style={styles.more}>
      <T as="small" soft>{children}</T>
      <Sign of="caret-right" size={13} colour={C.faint} bold />
    </Press>
  );
}

/** A heading with what leads on from it. */
export function Heading({ children, more, onMore }: { children: string; more?: string; onMore?(): void }) {
  return (
    <View style={styles.heading}>
      <T as="h2" style={styles.fits}>{children}</T>
      {more !== undefined && (onMore ? <More onPress={onMore} label={`${children}, ${more}`}>{more}</More> : <T as="small" soft>{more}</T>)}
    </View>
  );
}

/** One of a few, side by side. */
export function Segments<K extends string>({ of, value, onChange, label }: { of: { key: K; name: string }[]; value: K; onChange(key: K): void; label: string }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.segments}>
      {of.map(({ key, name }) => {
        const on = key === value;
        return (
          <Press key={key} accessibilityRole="radio" accessibilityState={{ checked: on }} knock={on ? null : 'tick'} hitSlop={{ top: 6, bottom: 6 }} onPress={() => { if (!on) onChange(key); }} style={[styles.segment, on && styles.chosen]}>
            <T as="small" strong centre numberOfLines={1} maxFontSizeMultiplier={1.25} colour={on ? C.ink : C.soft}>{name}</T>
          </Press>
        );
      })}
    </View>
  );
}

/** One of a few, in a row that may be longer than the screen. */
export function Chip({ children, icon, colour, on, onPress, style }: { children: ReactNode; icon?: IconName; colour?: string; on?: boolean; onPress(): void; style?: StyleProp<ViewStyle> }) {
  return (
    <Press accessibilityRole="radio" accessibilityState={{ checked: Boolean(on) }} knock={on ? null : 'tick'} hitSlop={{ top: 4, bottom: 4 }} onPress={onPress} style={[styles.chip, on && styles.dark, style]}>
      {icon && <Sign of={icon} size={18} colour={on ? '#ffffff' : colour} />}
      <T as="small" strong numberOfLines={1} maxFontSizeMultiplier={1.25} colour={on ? '#ffffff' : C.ink} style={styles.chipWord}>{children}</T>
    </Press>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.8, transform: [{ scale: 0.985 }] },
  off: { opacity: 0.45 },
  go: {
    minHeight: 58, borderRadius: 29, paddingHorizontal: 22, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9,
    backgroundColor: '#298141', ...gradient('linear-gradient(#2e8c48, #24763b)'), boxShadow: '0px 8px 20px rgba(36, 118, 59, 0.26)',
  },
  word: { color: '#ffffff', fontSize: 19, lineHeight: 24, flexShrink: 1 },
  quiet: { minHeight: 52, borderRadius: 26, paddingHorizontal: 20, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C.card },
  fits: { flexShrink: 1 },
  round: { alignItems: 'center', justifyContent: 'center', backgroundColor: C.card },
  floats: { backgroundColor: 'rgba(255, 255, 255, 0.92)', boxShadow: LIFT },
  more: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 0 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 28, marginBottom: 10 },
  segments: { flexDirection: 'row', backgroundColor: C.card, borderRadius: 14, padding: 3 },
  segment: { flex: 1, minHeight: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  chosen: { backgroundColor: '#ffffff', boxShadow: '0px 1px 3px rgba(20, 40, 30, 0.14)' },
  chip: { minHeight: 38, borderRadius: 19, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: C.card },
  dark: { backgroundColor: C.ink },
  chipWord: { fontFamily: FONT.strong, fontSize: 15, lineHeight: 20 },
});
