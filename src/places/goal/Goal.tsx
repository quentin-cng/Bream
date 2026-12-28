import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useHistory } from '../../health/history';
import { keep, useKeep } from '../../keep';
import { Card } from '../../look/Card';
import { Go, Quiet, Round } from '../../look/Press';
import { Badge } from '../../look/Sign';
import { T } from '../../look/T';
import { C } from '../../look/theme';
import { steps } from '../../numbers';
import { cleanGoal, goalOn, proposeGoal, typicalDay } from '../../rules/goal';
import { feel } from '../../shell/feel';
import { shell } from '../../shell/state';
import { words } from '../../words';

const w = words.goal;

/** From this day on; the days before keep the goal they had. */
export function setGoal(goal: number, today: string) {
  const goals = keep.get().goals.filter(({ from }) => from < today);
  keep.set({ goals: [...goals, { from: today, steps: cleanGoal(goal) }], seen: { ...keep.get().seen, goal: today } });
  feel('done');
}

/** Proposes a goal: at the start, and when one walks more or less than before. It never sets one by itself. */
export function GoalOffer({ today }: { today: string }) {
  const { days } = useHistory();
  const { goals } = useKeep();
  const typical = typicalDay(days, today);
  if (typical === null) return null;
  const offer = proposeGoal(typical);
  const held = goalOn(today, goals);
  const later = () => keep.set({ seen: { ...keep.get().seen, goal: today } });
  return (
    <Card style={styles.offer}>
      <View style={styles.head}>
        <Badge of="target" colour="#ffffff" ground={C.green} size={40} />
        <View style={styles.words}>
          {held !== null && <T as="small" soft>{offer > held ? w.further : w.nearer}</T>}
          <T as="h2">{w.offer(offer)}</T>
          <T as="small" soft>{w.usual(typical)}</T>
        </View>
      </View>
      <Go onPress={() => setGoal(offer, today)} style={styles.take}>{w.take}</Go>
      {held === null
        ? <Quiet onPress={() => shell.sheet(<GoalSheet today={today} />)} style={styles.other}>{w.other}</Quiet>
        : <Quiet onPress={later} style={styles.other}>{w.stay(held)}</Quiet>}
    </Card>
  );
}

/** One's own goal, by steps of 500 (250 below 5 000). */
export function GoalSheet({ today }: { today: string }) {
  const { days } = useHistory();
  const { goals } = useKeep();
  const typical = typicalDay(days, today);
  const held = goalOn(today, goals);
  const [goal, setNew] = useState(held ?? (typical === null ? 6000 : proposeGoal(typical)));
  return (
    <>
      <T as="h1">{w.title}</T>
      {typical !== null && <T soft style={styles.usual}>{w.usual(typical)}</T>}
      <GoalPicker goal={goal} onChange={setNew} />
      <T as="small" soft centre>{w.slowly}</T>
      <Go onPress={() => { setGoal(goal, today); shell.sheet(null); }} style={styles.take}>{w.set}</Go>
    </>
  );
}

function GoalPicker({ goal, onChange }: { goal: number; onChange(goal: number): void }) {
  const down = Math.max(500, goal - (goal <= 5000 ? 250 : 500));
  const up = Math.min(40000, goal + (goal < 5000 ? 250 : 500));
  return (
    <View
      style={styles.picker} accessible accessibilityRole="adjustable" accessibilityLabel={w.title} accessibilityValue={{ text: `${steps(goal)} ${w.unit}` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent: { actionName } }) => onChange(actionName === 'increment' ? up : down)}
    >
      <Round icon="minus" label={w.less} size={52} disabled={down === goal} onPress={() => onChange(down)} />
      <View style={styles.number}>
        <T as="count" centre numberOfLines={1} adjustsFontSizeToFit style={styles.goal}>{steps(goal)}</T>
        <T as="small" soft centre>{w.unit}</T>
      </View>
      <Round icon="plus" label={w.more} size={52} disabled={up === goal} onPress={() => onChange(up)} />
    </View>
  );
}

const styles = StyleSheet.create({
  offer: { marginTop: 14, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  words: { flex: 1, minWidth: 0 },
  take: { marginTop: 4 },
  other: { backgroundColor: 'transparent', minHeight: 44 },
  usual: { marginTop: -6 },
  picker: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginVertical: 12 },
  number: { flex: 1 },
  goal: { fontSize: 48, lineHeight: 54 },
});
