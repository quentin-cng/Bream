import { StyleSheet, View } from 'react-native';

import { keep, useKeep } from '../../keep';
import { Card } from '../../look/Card';
import { Press, Quiet } from '../../look/Press';
import { Badge, Sign } from '../../look/Sign';
import { T } from '../../look/T';
import { C } from '../../look/theme';
import { addMonths, dayOf } from '../../rules/day';
import { changeSince, moves } from '../../rules/weight';
import { shell } from '../../shell/state';
import { words } from '../../words';
import { shown } from '../progress/shown';
import { Spark } from './Chart';
import { Start } from './Start';
import { useHidden, useWeighings } from './weighings';

const w = words.weight;

/** The weight's trend on the first screen, for whoever follows it. Whoever came for their weight is offered it, until put away. */
export function WeightCard() {
  const { weight, why, seen } = useKeep();
  if (weight.on) return <Followed />;
  return why.includes('weight') && !seen.weight ? <Offer /> : null;
}

function Followed() {
  const { points } = useWeighings();
  const hidden = useHidden();
  if (!points.length) return null; // no empty card, and no word that one should weigh oneself
  const today = dayOf(new Date());
  const change = changeSince(points, addMonths(today, -1)); // as « Mois » in Progrès
  const trend = points[points.length - 1].kg;
  const recent = points.filter(({ day }) => day >= addMonths(today, -3));
  const word = change === null ? null : w.moves[moves(change)];
  const month = change === null ? null : Math.round(change * 10) === 0 ? w.card.steady : w.card.month(change);
  const says = hidden ? [w.card.title, word ?? w.begins] : [w.card.title, w.kg(trend), month];
  return (
    <Card onPress={() => { shown.set('weight'); shell.go('progress'); }} label={says.filter(Boolean).join(', ')} style={styles.card}>
      <View style={styles.words}>
        <T as="small" soft>{w.card.title}</T>
        {hidden ? <T as="h2">{word ?? w.begins}</T> : (
          <View style={styles.numbers}>
            <T as="h1" style={styles.trend}>{w.kg(trend)}</T>
            {month && <T as="small" strong colour={C.weight.words}>{month}</T>}
          </View>
        )}
      </View>
      {recent.length > 1 && <Spark points={recent} width={96} height={46} />}
    </Card>
  );
}

function Offer() {
  const away = () => keep.set({ seen: { ...keep.get().seen, weight: dayOf(new Date()) } });
  return (
    <Card style={styles.offer}>
      <View style={styles.head}>
        <Badge of="scales" colour={C.weight.words} ground={C.weight.pale} size={40} />
        <View style={styles.words}>
          <T as="h3">{w.offer.head}</T>
          <T as="small" soft>{w.offer.text}</T>
        </View>
        <Press accessibilityLabel={w.offer.away} hitSlop={4} onPress={away} style={styles.away}>
          <Sign of="x" size={16} colour={C.faint} bold />
        </Press>
      </View>
      <Quiet onPress={() => shell.open(<Start />)} style={styles.go}>{w.offer.go}</Quiet>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  words: { flex: 1, minWidth: 0 },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 },
  trend: { fontSize: 26, lineHeight: 32 },
  offer: { marginTop: 12, gap: 10, paddingRight: 8, paddingTop: 8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 4 },
  away: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start', marginTop: -4 },
  go: { backgroundColor: '#ffffff', minHeight: 44, marginRight: 8 },
});
