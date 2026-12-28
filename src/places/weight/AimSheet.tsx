import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { keep, useKeep } from '../../keep';
import { Go, Quiet } from '../../look/Press';
import { T } from '../../look/T';
import { dayOf } from '../../rules/day';
import { aimsUnder, fiveFits, reached } from '../../rules/weight';
import { shell } from '../../shell/state';
import { words } from '../../words';
import { Picker } from './inputs';
import { useWeighings } from './weighings';

const w = words.weight;

/** The way to the aim is measured from the day it was chosen; a change of it on the way keeps that day. */
function choose(aim: number, trend: number) {
  const { weight, seen } = keep.get();
  const fresh = weight.aim === null || reached(trend, weight.aim);
  keep.set({ weight: { ...weight, aim }, ...(fresh ? { seen: { ...seen, weightAim: dayOf(new Date()) } } : null) });
  shell.sheet(null);
}

export const dropAim = () => keep.set({ weight: { ...keep.get().weight, aim: null } });

/** A small aim, by half kilos, never under what the height allows. It is opened only where there is room for one. */
export function AimSheet() {
  const { weight, body } = useKeep();
  const { points } = useWeighings();
  const trend = points[points.length - 1]?.kg;
  const range = trend === undefined || body.cm === null ? null : aimsUnder(trend, body.cm);
  const [picked, setPicked] = useState<number | null>(null);
  const drop = weight.aim !== null && <Quiet gone onPress={() => { dropAim(); shell.sheet(null); }}>{w.aim.drop}</Quiet>;
  // Low by now: no other aim is offered, the one there is can be taken back.
  if (!range) {
    return weight.aim === null ? null : (
      <>
        <T as="h2" centre>{w.aim.title}</T>
        <T as="count" centre style={styles.aim}>{w.aimed(weight.aim)}</T>
        {drop}
      </>
    );
  }
  const clamp = (kg: number) => Math.max(range.least, Math.min(range.most, kg));
  const first = weight.aim !== null && weight.aim <= range.most ? clamp(weight.aim) : range.proposed;
  const aim = picked ?? first;
  const step = (by: number) => () => setPicked((now) => clamp((now ?? first) + by));
  return (
    <>
      <T as="h2" centre>{w.aim.title}</T>
      <Picker less={w.aim.less} more={w.aim.more} onLess={step(-0.5)} onMore={step(0.5)}>
        <T as="count" centre style={styles.aim}>{w.aimed(aim)}</T>
      </Picker>
      {fiveFits(trend!, body.cm!) && <T as="small" centre>{w.aim.enough}</T>}
      <T as="small" soft centre>{w.aim.pace}</T>
      <T as="small" soft centre style={styles.pace}>{w.aim.ask}</T>
      <Go onPress={() => choose(aim, trend!)}>{w.aim.set}</Go>
      {drop}
    </>
  );
}

const styles = StyleSheet.create({
  aim: { fontSize: 48, lineHeight: 56 },
  pace: { marginBottom: 6 },
});
