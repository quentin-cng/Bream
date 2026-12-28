import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { keep } from '../../keep';
import { Chip, Round } from '../../look/Press';
import { Badge } from '../../look/Sign';
import { T } from '../../look/T';
import { C, ROUND } from '../../look/theme';
import { reminding } from '../../phone/reminding';
import { dayOf } from '../../rules/day';
import { words } from '../../words';
import { TIMES } from '../hello/Hello';

const w = words.home.ask;
const SAID = 3000; // ms: so long it says what was noted

const never = () => keep.set({ seen: { ...keep.get().seen, moment: dayOf(new Date()) } });

/** When one walks best: a touch sets the reminder as the first start does, with the phone's own question. Asked until answered or put away. */
export function MomentOffer({ offered }: { offered: boolean }) {
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  useEffect(() => {
    if (said === null) return undefined;
    const read = setTimeout(() => setSaid(null), SAID);
    return () => clearTimeout(read);
  }, [said]);
  if (!offered && !busy && said === null) return null;

  const choose = async (hour: number, minute: number) => {
    if (busy) return;
    setBusy(true);
    keep.set({ reminder: { ...keep.get().reminder, hour, minute } });
    try {
      await reminding.turn(true);
      setSaid(keep.get().reminder.on ? w.noted(hour, minute) : words.reminders.refused);
      never();
    } catch (error) {
      console.warn('Bream could not ask to send reminders', error);
    }
    setBusy(false);
  };

  if (said !== null) {
    return (
      <View style={[styles.card, styles.head]} accessible accessibilityLiveRegion="polite">
        <Badge of="bell" colour={C.green} ground={C.steps.pale} size={44} />
        <T as="h3" style={styles.words}>{said}</T>
      </View>
    );
  }
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Badge of="bell" colour={C.green} ground={C.steps.pale} size={44} />
        <View style={styles.words}>
          <T as="h3">{w.head}</T>
          <T as="small" soft>{words.hello.remind.text}</T>
        </View>
        <Round icon="x" label={w.away} size={32} onPress={never} />
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel={w.head} style={styles.chips}>
        {TIMES.map(([key, , , hour, minute]) => (
          <Chip key={key} onPress={() => { void choose(hour, minute); }} style={styles.chip}>{words.hello.remind[key]}</Chip>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 14, borderRadius: ROUND, backgroundColor: C.card, padding: 16, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  words: { flex: 1, minWidth: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  // Two side by side on every phone: « Après le travail » still fits into half of the narrowest.
  chip: { flexGrow: 1, flexBasis: '44%', minHeight: 44, borderRadius: 22, paddingHorizontal: 6, backgroundColor: '#ffffff' },
});
