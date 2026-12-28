import { useEffect, useRef, type ReactNode, type Ref } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Press } from '../../look/Press';
import { Sign } from '../../look/Sign';
import { T } from '../../look/T';
import { C, FONT, ROUND } from '../../look/theme';

/** A round one that goes on while it is held. `by` must work from the latest value: it is called again and again. */
function Step({ icon, label, by }: { icon: 'minus' | 'plus'; label: string; by(): void }) {
  const going = useRef<ReturnType<typeof setInterval>>(undefined);
  const stop = () => clearInterval(going.current);
  useEffect(() => stop, []);
  return (
    <Press accessibilityLabel={label} onPress={by} delayLongPress={350} onLongPress={() => { stop(); going.current = setInterval(by, 80); }} onPressOut={stop} style={styles.step}>
      <Sign of={icon} size={22} bold />
    </Press>
  );
}

/** A number between its − and its +. */
export function Picker({ less, more, onLess, onMore, children }: { less: string; more: string; onLess(): void; onMore(): void; children: ReactNode }) {
  return (
    <View style={styles.picker}>
      <Step icon="minus" label={less} by={onLess} />
      <View style={styles.middle}>{children}</View>
      <Step icon="plus" label={more} by={onMore} />
    </View>
  );
}

/** A whole number to type, under its name. The phone's figures have no key that leads on: `onFull` is called with the last one typed. */
export function Field({ label, value, onChange, digits, input, onFull }: {
  label: string; value: string; onChange(value: string): void; digits: number; input?: Ref<TextInput>; onFull?(): void;
}) {
  const change = (text: string) => {
    const next = text.replace(/\D/g, '').slice(0, digits);
    onChange(next);
    if (next.length === digits && value.length < digits) onFull?.();
  };
  return (
    <View style={styles.field}>
      <T as="small" soft>{label}</T>
      <TextInput
        ref={input}
        value={value}
        onChangeText={change}
        accessibilityLabel={label}
        keyboardType="number-pad"
        inputMode="numeric"
        maxFontSizeMultiplier={1.3}
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  step: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card, userSelect: 'none' },
  picker: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginVertical: 8 },
  middle: { flex: 1, minWidth: 0, alignItems: 'center' },
  field: { backgroundColor: C.card, borderRadius: ROUND, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4 },
  input: { fontFamily: FONT.bold, fontSize: 24, color: C.ink, minHeight: 44, padding: 0, width: '100%', fontVariant: ['tabular-nums'] },
});
