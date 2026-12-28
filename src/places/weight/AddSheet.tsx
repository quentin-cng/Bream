import { useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Go, Quiet } from '../../look/Press';
import { T } from '../../look/T';
import { C, FONT } from '../../look/theme';
import { dayOf } from '../../rules/day';
import { farFromTrend } from '../../rules/weight';
import { shell } from '../../shell/state';
import { words } from '../../words';
import { Picker } from './inputs';
import { addWeighing, useHidden, useWeighings } from './weighings';

const w = words.weight;
const LEAST = 30;
const MOST = 300;

/** A comma or a point, both are a decimal mark. null: no number. */
const typed = (text: string) => (/^\d+([.,]\d*)?$/.test(text) ? Math.round(Number(text.replace(',', '.')) * 10) / 10 : null);

/** One weighing of now. It begins with the last one, or empty with the keys open: there is none, or it is not to be seen. */
export function AddSheet() {
  const { list, points } = useWeighings();
  const hidden = useHidden();
  const [text, setText] = useState(() => (hidden || !list?.length ? '' : w.tenth(list[list.length - 1].kg)));
  const [empty] = useState(text === '');
  const [asks, setAsks] = useState(false);
  const [busy, setBusy] = useState(false);
  const kg = typed(text);
  const fits = kg !== null && kg >= LEAST && kg <= MOST;
  const input = useRef<TextInput>(null);
  // The keys, once the sheet has come: a browser scrolls the whole app to a field that takes them while it is still below the screen.
  useEffect(() => {
    if (!empty) return undefined;
    const come = setTimeout(() => input.current?.focus(), 400);
    return () => clearTimeout(come);
  }, [empty]);

  const change = (next: string) => { setText(next); setAsks(false); };
  const step = (by: number) => () => {
    setAsks(false);
    setText((now) => {
      const from = typed(now);
      return from === null ? now : w.tenth(Math.max(LEAST, Math.min(MOST, from + by)));
    });
  };
  const save = async () => {
    if (!fits || busy) return;
    setBusy(true);
    await addWeighing(kg);
    shell.sheet(null);
  };

  return (
    <>
      <T as="h2" centre>{w.add.title}</T>
      <Picker less={w.add.less} more={w.add.more} onLess={step(-0.1)} onMore={step(0.1)}>
        <View style={styles.number}>
          <TextInput
            ref={input}
            value={text}
            onChangeText={(next) => change(next.replace(/[^\d.,]/g, '').slice(0, 5))}
            accessibilityLabel={w.add.field}
            keyboardType="decimal-pad"
            inputMode="decimal"
            selectTextOnFocus
            maxFontSizeMultiplier={1.2}
            style={styles.input}
          />
          <T soft style={styles.unit}>{w.unit}</T>
        </View>
      </Picker>
      {text !== '' && !fits && <T as="small" soft centre>{w.add.range}</T>}
      {asks ? (
        <>
          <T centre style={styles.ask}>{w.add.far}</T>
          <Go disabled={busy} onPress={() => { void save(); }}>{w.add.yes}</Go>
          <Quiet onPress={() => setAsks(false)}>{w.add.fix}</Quiet>
        </>
      ) : (
        <Go disabled={!fits || busy} onPress={() => { if (fits && farFromTrend(points, kg, dayOf(new Date()))) setAsks(true); else void save(); }}>{w.add.save}</Go>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  number: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 6 },
  unit: { marginBottom: 12 },
  // As wide as the longest weight, so that the unit stays beside it on every system.
  input: { fontFamily: FONT.bold, fontSize: 48, color: C.ink, width: 136, minHeight: 64, padding: 0, textAlign: 'center', fontVariant: ['tabular-nums'], backgroundColor: C.card, borderRadius: 16 },
  ask: { marginBottom: 2 },
});
