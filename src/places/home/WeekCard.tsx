import { StyleSheet, View } from 'react-native';

import { useHistory } from '../../health/history';
import type { Day } from '../../health/source';
import { useKeep } from '../../keep';
import { Card } from '../../look/Card';
import { Heading } from '../../look/Press';
import { Ring } from '../../look/Ring';
import { Sign } from '../../look/Sign';
import { T } from '../../look/T';
import { C } from '../../look/theme';
import { letterOf, longDay, steps } from '../../numbers';
import { goalOn } from '../../rules/goal';
import { weekOf } from '../../rules/week';
import { shell } from '../../shell/state';
import { words } from '../../words';
import { Streak } from './Streak';

const w = words.home.week;

const open = () => shell.sheet(<Streak />);

/** The seven days of this week, each a ring that fills towards the goal it had. All of it opens what the series is. */
export function WeekCard({ today }: { today: Day }) {
  const { days } = useHistory();
  const { goals, rest, gentle } = useKeep();
  const week = weekOf({ today: today.date, days, goals, rest });
  const walked = new Map(days.slice(-7).map((day) => [day.date, day.steps]));
  const more = week.full ? w.full : w.of(week.done, week.wanted);
  const rested = week.days.some(({ state }) => state === 'rest');
  // Read out as one, as all of it is one thing to touch.
  const says = week.days.map(({ day, state }) => {
    const known = walked.get(day) ?? null; // null: nothing to be seen, which is not 0
    return [longDay(day), w.states[state], known !== null && !gentle && `${steps(known)} pas`].filter(Boolean).join(', ');
  });
  return (
    <>
      <Heading more={more} onMore={open}>{w.title}</Heading>
      <Card style={styles.week} onPress={open} label={[more, ...says].join('. ')}>
        <View style={styles.days}>{week.days.map(({ day, state }) => {
          const goal = goalOn(day, goals);
          const count = walked.get(day) ?? 0;
          const here = state === 'today' || day === today.date;
          return (
            <View key={day} style={styles.day}>
              <View style={styles.ring}>
                <Ring share={goal ? count / goal : 0} size={36} thick={4.5} ground={state === 'future' ? '#e9ede7' : undefined} />
                {state === 'reached' && <View style={styles.check}><Sign of="check" size={15} colour={C.green} bold /></View>}
                {state === 'rest' && <View style={styles.check}><Sign of="moon" size={15} colour={C.soft} /></View>}
              </View>
              <T as="tiny" strong={here} colour={here ? C.ink : C.soft} style={here && styles.here}>{letterOf(day)}</T>
            </View>
          );
        })}</View>
        {rested && (
          <View style={styles.rests}>
            <Sign of="moon" size={14} colour={C.soft} />
            <T as="tiny" soft style={styles.fits}>{w.rests(rest)}</T>
          </View>
        )}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  week: { paddingHorizontal: 14, paddingTop: 14, paddingBottom: 11 },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  rests: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 9 },
  fits: { flexShrink: 1 },
  day: { alignItems: 'center', gap: 5 },
  ring: { width: 36, height: 36 },
  check: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  here: { textDecorationLine: 'underline' },
});
