import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { useHistory } from '../../health/history';
import { useKeep } from '../../keep';
import { Go, Press } from '../../look/Press';
import { Sign } from '../../look/Sign';
import { T } from '../../look/T';
import { C } from '../../look/theme';
import { dayOf } from '../../rules/day';
import { goalOn } from '../../rules/goal';
import { nextWalk } from '../../rules/plan';
import { lineOf } from '../../rules/today';
import { shell } from '../../shell/state';
import { timer } from '../../walk/facts';
import { walker } from '../../walk/here';
import { useGoing } from '../../walk/use';
import { useWalks } from '../../walk/walks';
import { words } from '../../words';
import { PlanPage } from '../plan/PlanPage';
import { Start } from './Start';

const w = words.home;

/** To be off, or back to the walk that goes; under it at most one line: about today, or before the first walk what the button is for. */
export function WalkButton() {
  const going = useGoing();
  const { days } = useHistory(); // Health is asked every few seconds: one's moment comes and goes with that
  const { plan, reminder, goals, gentle } = useKeep();
  const { walks } = useWalks();
  const narrow = useWindowDimensions().width < 360;
  if (!walker.can) return null;
  if (going.phase !== 'none') {
    return <Go icon="person-simple-walk" label={words.walk.open} onPress={() => shell.walk(true)} style={styles.go}>{going.phase === 'paused' ? w.paused : w.going(timer(going.seconds))}</Go>;
  }
  const now = new Date();
  const day = days[days.length - 1];
  const goal = goalOn(day.date, goals);
  const line = lineOf({
    plan, reminder, now,
    walked: walks.some(({ start }) => dayOf(new Date(start)) === dayOf(now)),
    reached: goal !== null && Math.floor(day.steps ?? 0) >= goal,
  });
  const says = line === null ? '' : line.kind === 'done' ? w.ofDay.done(line.done) : line.kind === 'moment' ? w.ofDay.moment(w.ofDay.parts[line.part])
    : line.mine ? w.ofDay.mine(line.nth) : w.ofDay.nth(line.week, line.nth);
  const due = line?.kind === 'due';
  const said = [styles.said, narrow && styles.tight]; // the longest of these lines is one line on the narrowest phone too
  return (
    <>
      <Go icon="person-simple-walk" onPress={() => shell.sheet(<Start />)} style={styles.go}>
        {!due ? w.walk : gentle ? w.ofDay.plain : w.ofDay.due(nextWalk(plan!).minutes)}
      </Go>
      {line === null && !walks.length && <T as="small" soft centre style={styles.why}>{w.walkWhy}</T>}
      {line?.kind === 'moment' && <View style={styles.line}><T as="small" soft centre style={said}>{says}</T></View>}
      {line !== null && line.kind !== 'moment' && (
        <Press accessibilityLabel={says} onPress={() => shell.open(<PlanPage />)} style={styles.line}>
          {line.kind === 'done' && <Sign of="check-circle" size={17} colour={C.green} />}
          <T as="small" soft centre style={said}>{says}</T>
          <Sign of="caret-right" size={12} colour={C.faint} bold />
        </Press>
      )}
    </>
  );
}

/** The same over the bar of every other place. */
export function WalkStrip({ bottom }: { bottom: number }) {
  const going = useGoing();
  const { gentle } = useKeep();
  if (going.phase === 'none') return null;
  return (
    <Press accessibilityLabel={words.walk.open} onPress={() => shell.walk(true)} style={[styles.strip, { bottom }]}>
      <Sign of="person-simple-walk" size={20} colour="#ffffff" />
      <T as="small" strong colour="#ffffff" numberOfLines={1}>{going.phase === 'paused' ? w.paused : w.going(timer(going.seconds))}</T>
      {going.steps !== null && !gentle && <T as="small" colour="#ffffff" numberOfLines={1}>{words.walk.count(going.steps)}</T>}
    </Press>
  );
}

const styles = StyleSheet.create({
  go: { marginTop: 16 },
  // Its words stand as far from the button as from the card that follows: it takes back the air above that one.
  line: { minHeight: 44, marginBottom: -12, marginHorizontal: -12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  why: { marginTop: 10 },
  said: { flexShrink: 1 },
  tight: { fontSize: 13 },
  strip: { position: 'absolute', alignSelf: 'center', minHeight: 40, borderRadius: 20, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.green, boxShadow: '0px 6px 18px rgba(20, 60, 40, 0.28)' },
});
