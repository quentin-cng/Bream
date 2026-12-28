import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useHistory } from '../../health/history';
import { useKeep } from '../../keep';
import { Card } from '../../look/Card';
import { Go, Segments } from '../../look/Press';
import { Badge, type IconName } from '../../look/Sign';
import { T } from '../../look/T';
import { C } from '../../look/theme';
import { addMonths, dayOf } from '../../rules/day';
import { aimsUnder, changeSince, monthEnergy, moves, type Point } from '../../rules/weight';
import { shell } from '../../shell/state';
import { words } from '../../words';
import { Note } from '../home/Notes';
import { AddSheet } from './AddSheet';
import { AimCard } from './AimCard';
import { Chart } from './Chart';
import { Start } from './Start';
import { loadWeighings, useHidden, useWeighings } from './weighings';
import { AllWeighings, Weighings } from './List';

const w = words.weight;
const MONTHS = { month: 1, quarter: 3, year: 12 };
type Stretch = keyof typeof MONTHS;

/** All of the weight, under its chip in Progrès. */
export function WeightPanel() {
  const { weight } = useKeep();
  return weight.on ? <Followed /> : <Invite />;
}

function Invite() {
  const lines: [IconName, string][] = [['path', w.invite.curve], ['lock-simple', w.invite.stays], ['leaf', w.invite.hide]];
  return (
    <View style={styles.invite}>
      <T as="h2">{w.invite.head}</T>
      {lines.map(([icon, text]) => (
        <View key={icon} style={styles.line}>
          <Badge of={icon} colour={C.weight.words} ground={C.weight.pale} size={44} />
          <T soft style={styles.fits}>{text}</T>
        </View>
      ))}
      <Go onPress={() => shell.open(<Start />)} style={styles.follow}>{w.invite.follow}</Go>
    </View>
  );
}

function Followed() {
  const { body } = useKeep();
  const { list, points, failed } = useWeighings();
  const hidden = useHidden();
  const [stretch, setStretch] = useState<Stretch>('quarter');
  const add = <Go icon="plus" bold onPress={() => shell.sheet(<AddSheet />)} style={styles.add}>{w.panel.add}</Go>;

  if (!list) return failed ? <View style={styles.invite}><Note {...w.panel.error} onPress={() => { void loadWeighings(); }} /></View> : null;
  if (!list.length) {
    return (
      <View style={styles.invite}>
        <T as="h2" centre>{w.panel.first}</T>
        <T soft centre>{w.panel.firstWhy}</T>
        {add}
        <Walks kilos={null} />
      </View>
    );
  }
  const today = dayOf(new Date());
  const from = addMonths(today, -MONTHS[stretch]);
  const name = w.panel.stretches[stretch];
  const { kg } = points[points.length - 1];
  const change = changeSince(points, from);
  const says = change === null ? '' : hidden ? w.moves[moves(change)].toLowerCase() : w.panel.between(kg - change, kg);
  const low = body.cm !== null && aimsUnder(kg, body.cm) === null; // then no word that praises spending energy
  return (
    <>
      <View style={styles.segments}>
        <Segments<Stretch> label={w.panel.stretch} value={stretch} onChange={setStretch} of={(Object.keys(MONTHS) as Stretch[]).map((key) => ({ key, name: w.panel.stretches[key] }))} />
      </View>
      <Trend points={points} from={from} over={points[0].day <= from ? w.panel.within[stretch] : w.panel.since(points[0].day, today)} hidden={hidden} />
      <Chart weighings={list} points={points} from={from} today={today} hidden={hidden} label={w.panel.curve(name, says)} />
      <T as="small" soft style={styles.sentence}>{w.panel.sentence}</T>
      {add}
      <AimCard points={points} />
      {!low && <Walks kilos={kg} />}
      <Weighings list={list.slice(-5)} more={list.length > 5 ? () => shell.open(<AllWeighings />) : undefined} />
    </>
  );
}

/** « Ta tendance » and how it changed over the stretch; without the numbers, in words. */
function Trend({ points, from, over, hidden }: { points: Point[]; from: string; over: string; hidden: boolean }) {
  const trend = points[points.length - 1].kg;
  const change = changeSince(points, from);
  return (
    <View style={styles.trend}>
      <View accessible style={styles.fits}>
        <T as="small" soft>{w.panel.trend}</T>
        {hidden ? <T as="h1">{change === null ? w.begins : w.moves[moves(change)]}</T> : (
          <View style={styles.number}>
            <T as="count">{w.tenth(trend)}</T>
            <T soft>{w.unit}</T>
          </View>
        )}
      </View>
      {!hidden && change !== null && (
        <View accessible style={styles.changed}>
          <View style={styles.change}><T as="small" strong colour={C.weight.words}>{w.change(change)}</T></View>
          <T as="tiny" soft>{over}</T>
        </View>
      )}
    </View>
  );
}

/** What walking gives. No sum of energy is ever turned into kilos. */
function Walks({ kilos }: { kilos: number | null }) {
  const { days } = useHistory();
  const hidden = useHidden();
  const energy = hidden ? null : monthEnergy(days, dayOf(new Date()), kilos);
  return (
    <Card style={styles.walks}>
      <Badge of="footprints" colour={C.steps.sign} ground="#ffffff" size={44} />
      <T as="small" style={styles.fits}>
        <T as="small" strong>{w.walks.head}</T>
        <T as="small" soft> {energy === null ? w.walks.plain : w.walks.energy(energy.kcal, energy.counted)} {w.walks.food}</T>
      </T>
    </Card>
  );
}

const styles = StyleSheet.create({
  invite: { marginTop: 24, gap: 14 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  fits: { flex: 1, minWidth: 0 },
  follow: { marginTop: 10 },
  segments: { marginTop: 16 },
  trend: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18 },
  number: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  changed: { alignItems: 'center', gap: 3 },
  change: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: C.weight.pale },
  sentence: { marginTop: 8 },
  add: { marginTop: 16 },
  walks: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
});
