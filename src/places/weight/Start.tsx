import { useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, StyleSheet, View, type TextInput } from 'react-native';

import { keep } from '../../keep';
import { Chip, Go } from '../../look/Press';
import { T } from '../../look/T';
import { dayOf } from '../../rules/day';
import { adult } from '../../rules/weight';
import { Page } from '../../shell/Page';
import { shell } from '../../shell/state';
import { words } from '../../words';
import { AddSheet } from './AddSheet';
import { Field } from './inputs';
import { allWeighings, loadWeighings } from './weighings';

const w = words.weight.start;

/**
 * The page before the weight is followed: for adults, and not in pregnancy or with an eating disorder. What is answered to that is kept
 * nowhere. Whoever is turned away is not offered it again on the first screen: that alone is written down, as when the offer is put away.
 */
export function Start() {
  const [born, setBorn] = useState('');
  const [cm, setCm] = useState('');
  const [of18, setOf18] = useState<boolean | null>(null);
  const [risk, setRisk] = useState<boolean | null>(null);
  const [off, setOff] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const height = useRef<TextInput>(null);
  const today = dayOf(new Date());
  const year = Number(born);
  const tall = Number(cm);
  const known = year >= 1900 && year <= Number(today.slice(0, 4));
  const unsure = known && adult(year, today) === null;
  const grown = unsure ? of18 : adult(year, today);
  const ready = known && grown !== null && tall >= 100 && tall <= 250 && risk !== null;

  const go = async () => {
    Keyboard.dismiss();
    keep.set({ seen: { ...keep.get().seen, weight: today } });
    if (!grown) return setOff(w.young);
    if (risk) return setOff(w.care);
    setBusy(true);
    await loadWeighings(); // Health asks here
    const { weight, body } = keep.get();
    keep.set({ body: { ...body, born: year, cm: tall }, weight: { ...weight, on: true } });
    shell.close();
    if (!allWeighings().length) shell.sheet(<AddSheet />);
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.all}>
      <Page title={off ? w.off : w.title} foot={off ? <Go onPress={shell.close}>{w.ok}</Go> : <Go disabled={!ready || busy} onPress={() => { void go(); }}>{w.next}</Go>}>
        {off ? <T soft>{off}</T> : (
          <View style={styles.form}>
            <Field label={w.born} value={born} onChange={setBorn} digits={4} onFull={() => (cm ? Keyboard.dismiss() : height.current?.focus())} />
            <Field label={w.cm} value={cm} onChange={setCm} digits={3} input={height} onFull={Keyboard.dismiss} />
            {unsure && <Question asks={w.grown} answer={of18} onAnswer={setOf18} />}
            <Question asks={w.risk} answer={risk} onAnswer={setRisk} />
            <T as="small" soft>{w.why}</T>
          </View>
        )}
      </Page>
    </KeyboardAvoidingView>
  );
}

function Question({ asks, answer, onAnswer }: { asks: string; answer: boolean | null; onAnswer(yes: boolean): void }) {
  const say = (yes: boolean) => () => { Keyboard.dismiss(); onAnswer(yes); };
  return (
    <>
      <T as="h3" style={styles.question}>{asks}</T>
      <View accessibilityRole="radiogroup" accessibilityLabel={asks} style={styles.answers}>
        <Chip on={answer === false} onPress={say(false)} style={styles.answer}>{w.no}</Chip>
        <Chip on={answer === true} onPress={say(true)} style={styles.answer}>{w.yes}</Chip>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1 },
  form: { gap: 10 },
  question: { marginTop: 14 },
  answers: { flexDirection: 'row', gap: 10 },
  answer: { flex: 1, minHeight: 48, borderRadius: 24 },
});
