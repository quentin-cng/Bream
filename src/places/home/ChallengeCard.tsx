import { StyleSheet, View } from 'react-native';

import { history, useHistory } from '../../health/history';
import { keep, useKeep } from '../../keep';
import { Card } from '../../look/Card';
import { Press } from '../../look/Press';
import { Track } from '../../look/Ring';
import { Badge, Sign } from '../../look/Sign';
import { T } from '../../look/T';
import { C } from '../../look/theme';
import { longDay } from '../../numbers';
import { challengeOf, newFinds } from '../../rules/challenge';
import { addDays } from '../../rules/day';
import { nextFind } from '../../rules/finds';
import { walker } from '../../walk/here';
import { useWalks, walks } from '../../walk/walks';
import { shell } from '../../shell/state';
import { words } from '../../words';
import { FindPicture } from '../finds/FindPicture';
import { FindSheet } from '../finds/Finds';
import { FIND_WORDS } from '../finds/words';

const w = words.challenge;

const recorded = () => ({ walks: walks.get().walks, can: { walks: walker.can } });

/** Writes down the weeks whose challenge was done, also when nobody looks at the card. */
function keepFinds() {
  const { days, at, begins } = history.get();
  if (at === null || begins === null) return; // only once Health has spoken, and the whole year is there
  const { goals, first, finds } = keep.get();
  const news = newFinds({ today: days[days.length - 1].date, days, goals, first, ...recorded(), found: finds });
  if (news) keep.set({ finds: news });
}

history.subscribe(keepFinds);
walks.subscribe(keepFinds); // a walk that has just been kept may be the one that was asked for

/** The small challenge of this week: what it asks and how far one is. */
export function ChallengeCard() {
  const { days } = useHistory();
  const { goals, first, finds, gentle } = useKeep();
  useWalks(); // drawn anew when a walk is kept
  const today = days[days.length - 1].date;
  const challenge = challengeOf({ today, days, goals, first, ...recorded() });
  if (!challenge) return null;
  const { week, kind, target, have, share } = challenge;
  // What is written down holds, also when Health has since lowered a number.
  const find = finds.find((one) => one.day >= week && one.day <= addDays(week, 6));
  const done = find?.day ?? challenge.done;

  const asks = gentle ? w.gentle[kind] : w.asks[kind](target);
  const count = !gentle && finds.length ? w.count(finds.length) : '';
  const reached = done ? w.done(longDay(done).split(' ')[0]) : '';
  // One flag is nothing to count: the bar shows how near the weekend came.
  const far = done || gentle || kind === 'fin' ? '' : w.of(w.have(kind, have), w.have(kind, target));

  const brought = find && FIND_WORDS[find.id] ? words.finds.brought(FIND_WORDS[find.id].name) : '';
  const promise = !done && nextFind(finds, week) ? words.finds.promise : '';
  return (
    <Card style={styles.card}>
      <View accessible accessibilityLabel={[w.title, count, asks, reached || far, promise].filter(Boolean).join('. ')} style={styles.all}>
        <View style={styles.head}>
          <Badge of="flag" colour="#ffffff" ground={C.gold.sign} size={40} />
          <View style={styles.words}>
            <T as="h3">{w.title}</T>
            {count ? <T as="small" soft>{count}</T> : null}
          </View>
        </View>
        <T>{asks}</T>
        <Track share={done ? 1 : share} />
        {reached ? (
          <View style={styles.done}>
            <Sign of="check-circle" size={20} colour={C.green} />
            <T as="small" strong colour={C.steps.words}>{reached}</T>
          </View>
        ) : far || promise ? <T as="small" soft>{[far, promise].filter(Boolean).join('. ')}</T> : null}
      </View>
      {brought ? (
        <Press onPress={() => shell.sheet(<FindSheet id={find!.id} />)} style={styles.found}>
          <FindPicture id={find!.id} size={40} />
          <T as="small" strong style={styles.words}>{brought}</T>
          <Sign of="caret-right" size={14} colour={C.ghost} bold />
        </Press>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 14 },
  all: { gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  words: { flex: 1, minWidth: 0 },
  done: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  found: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, padding: 10, borderRadius: 18, backgroundColor: C.page },
});
