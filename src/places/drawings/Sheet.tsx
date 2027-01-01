import { Image, StyleSheet, View } from 'react-native';

import { useHistory } from '../../health/history';
import { useKeep } from '../../keep';
import { Go } from '../../look/Press';
import { T } from '../../look/T';
import { C, ROUND } from '../../look/theme';
import { typicalDay } from '../../rules/goal';
import { shell } from '../../shell/state';
import { words } from '../../words';
import { nameOf, under } from '../album/folk';
import { pictureHere } from './here';
import { nameOfPiece, useShelf } from './use';

const w = words.drawings;

/** One drawing, large: who lives there and since when, or who will come and what it costs. toCome: it is not painted yet. */
export function DrawingSheet({ id, toCome }: { id: string; toCome?: boolean }) {
  const shelf = useShelf();
  const { days } = useHistory();
  const { gentle } = useKeep();
  if (!shelf) return null;
  const today = days[days.length - 1].date;
  const now = toCome && shelf.next?.id === id ? shelf.next : null;
  const ahead = now ? shelf.now! : toCome ? shelf.toCome.find((one) => one.id === id) : undefined;
  const done = ahead ? undefined : shelf.painted.find((one) => one.id === id); // also one that was painted since the sheet was opened
  const who = (done ?? ahead)?.who.map(nameOf) ?? [];
  const left = now ? now.missing : ahead?.steps;
  const typical = typicalDay(days, today);

  return (
    <View style={styles.all}>
      <View style={styles.card}><Image source={pictureHere(id)} fadeDuration={0} accessible={false} alt="" style={styles.picture} /></View>
      <T as="h1" centre>{nameOfPiece(id)}</T>
      {who.length > 0 && <T centre>{done ? w.lives(who) : w.comes(who)}</T>}
      {done?.since ? <T soft centre>{w.since(done.since, today)}</T> : null}
      {ahead && under(id) ? <T soft centre>{w.onHouse}</T> : null}
      {ahead && ahead.after > 0 ? <T soft centre>{gentle ? w.afterGentle : w.afterWhy(ahead.after)}</T> : null}
      {left !== undefined && (
        <View style={styles.cost}>
          {now?.finishes ? <T soft centre>{w.soonWhy}</T> : (
            <>
              {!gentle && <T as="h3" centre>{now ? w.still(left) : w.price(left)}</T>}
              {typical ? <T soft centre>{(gentle ? w.daysGentle : w.days)(left / typical)}</T> : null}
            </>
          )}
        </View>
      )}
      <Go onPress={shell.enter} style={styles.go}>{w.go}</Go>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { alignItems: 'center', gap: 4 },
  card: { borderRadius: ROUND, backgroundColor: C.card, marginBottom: 10 },
  picture: { width: 208, height: 208 },
  cost: { marginTop: 8, gap: 2 },
  go: { alignSelf: 'stretch', marginTop: 16 },
});
