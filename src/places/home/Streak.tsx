import { StyleSheet, View } from 'react-native';

import { useHistory } from '../../health/history';
import { useKeep } from '../../keep';
import { Quiet } from '../../look/Press';
import { Badge } from '../../look/Sign';
import { T } from '../../look/T';
import { C } from '../../look/theme';
import { goalOn } from '../../rules/goal';
import { streakOf } from '../../rules/streak';
import { weekOf } from '../../rules/week';
import { shell } from '../../shell/state';
import { words } from '../../words';

const w = words.home.streak;

/** What the series is: a day with the goal, the rest days and what is left of them in this week, a whole week. */
export function Streak() {
  const { days } = useHistory();
  const { goals, rest, gentle } = useKeep();
  const asked = { today: days[days.length - 1].date, days, goals, rest };
  const week = weekOf(asked);
  const taken = week.days.filter(({ state }) => state === 'rest').length;
  return (
    <View style={styles.all}>
      <Badge of="fire" colour="#ffffff" ground={C.flame} size={64} />
      <T as="h1" centre>{w.head(streakOf(asked))}</T>
      <T centre soft>{w.day(gentle ? null : goalOn(asked.today, goals))}</T>
      <T centre soft>{w.rest(rest)}{rest > 0 ? ` ${w.left(rest - taken, rest)}` : ''}</T>
      <T centre soft>{w.whole(week.wanted)}</T>
      <Quiet onPress={() => shell.sheet(null)} style={styles.ok}>{w.ok}</Quiet>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { alignItems: 'center', gap: 8, paddingTop: 6 },
  ok: { alignSelf: 'stretch', marginTop: 10 },
});
