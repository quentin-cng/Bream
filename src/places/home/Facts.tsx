import { StyleSheet, View } from 'react-native';

import type { Day } from '../../health/source';
import { Sign, type IconName } from '../../look/Sign';
import { T } from '../../look/T';
import { C } from '../../look/theme';
import { distance, duration, steps } from '../../numbers';
import { amountOn, type Measure } from '../../rules/count';
import { words } from '../../words';

const w = words.home.facts;

/** What else today did. What Health has of no day at all is left out: that is not zero. */
export function Facts({ days }: { days: Day[] }) {
  const today = days[days.length - 1].date;
  const said = (of: Measure, write: (amount: number) => string) => {
    const amount = amountOn(days, today, today, of);
    return amount === null ? null : write(amount);
  };
  const all: [IconName, string, string | null, string][] = [
    ['map-pin', C.distance.sign, said('metres', distance), w.distance],
    ['lightning', C.energy.sign, said('kcal', (kcal) => `${steps(kcal)}\u00a0kcal`), w.energy],
    ['timer', C.time.sign, said('minutes', duration), w.time],
  ];
  const known = all.filter(([, , value]) => value !== null);
  if (!known.length) return null;
  return (
    <View style={styles.strip}>
      {known.map(([icon, colour, value, name], i) => (
        <View key={name} accessible accessibilityLabel={`${value} ${name}`} style={[styles.fact, i > 0 && styles.line]}>
          <View style={styles.value}>
            <Sign of={icon} size={17} colour={colour} />
            <T as="h3" numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.number}>{value}</T>
          </View>
          <T as="tiny" soft numberOfLines={1}>{name}</T>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', backgroundColor: C.card, borderRadius: 20, paddingTop: 13, paddingBottom: 12, paddingHorizontal: 4, marginTop: 14 },
  fact: { flex: 1, alignItems: 'center', gap: 1, borderColor: C.line },
  line: { borderLeftWidth: 1 },
  value: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  number: { fontSize: 18 },
});
