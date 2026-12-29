import { useEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { speak } from '../../game/speak';
import { useHistory } from '../../health/history';
import { useKeep } from '../../keep';
import { Heading, Press, Quiet } from '../../look/Press';
import { T } from '../../look/T';
import { C, ROUND, SIDE } from '../../look/theme';
import { FINDS, SEASONS } from '../../rules/finds';
import { Page } from '../../shell/Page';
import { shell } from '../../shell/state';
import { words } from '../../words';
import { FindPicture } from './FindPicture';
import { FIND_WORDS } from './words';

const w = words.finds;

export const nameOfFind = (id: string) => FIND_WORDS[id].name[0].toUpperCase() + FIND_WORDS[id].name.slice(1);

/** What one has found, the newest first. Past the last of them a done week is written down too, without a thing (newFinds). */
export function useFound() {
  return useKeep().finds.filter(({ id }) => FIND_WORDS[id]).reverse();
}

/** In Profil: the newest of them in a row, or how one comes to the first. */
export function Finds() {
  const found = useFound();
  return (
    <>
      <Heading more={w.count(found.length, FINDS.length)} onMore={() => shell.open(<AllFinds />)}>{w.title}</Heading>
      {found.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.row} contentContainerStyle={styles.cards}>
          {found.map(({ id }) => (
            <Press key={id} accessibilityLabel={nameOfFind(id)} onPress={() => shell.sheet(<FindSheet id={id} />)} style={styles.card}><FindPicture id={id} size={64} /></Press>
          ))}
        </ScrollView>
      ) : (
        <Press onPress={() => shell.open(<AllFinds />)} style={styles.none}><T as="small" soft>{w.none}</T></Press>
      )}
    </>
  );
}

/** All of them, season by season: what is still to be found is there as a shade. */
export function AllFinds() {
  const found = new Set(useFound().map(({ id }) => id));
  const { example } = useHistory();
  return (
    <Page title={w.title} example={example}>
      <T soft>{found.size ? w.how : w.none}</T>
      {SEASONS.map((season) => {
        const all = FINDS.filter((find) => find.season === season);
        const here = all.filter(({ id }) => found.has(id));
        const left = all.filter(({ id }) => !found.has(id));
        return (
          <View key={season}>
            <Heading more={w.count(here.length, all.length)}>{w.seasons[season]}</Heading>
            <View style={styles.grid}>
              {here.map(({ id }) => (
                <Press key={id} accessibilityLabel={nameOfFind(id)} onPress={() => shell.sheet(<FindSheet id={id} />)} style={styles.one}>
                  <View style={styles.square}><FindPicture id={id} size={62} /></View>
                  <T as="tiny" centre>{nameOfFind(id)}</T>
                </Press>
              ))}
              {left.map(({ id }, i) => (
                <View key={id} style={styles.one} accessible={i === 0} aria-hidden={i > 0} accessibilityLabel={i === 0 ? w.hiddenOf(left.length) : undefined}>
                  <View style={[styles.square, styles.empty]}><FindPicture id={id} size={62} hidden /></View>
                </View>
              ))}
            </View>
          </View>
        );
      })}
    </Page>
  );
}

/** One of them, large. */
export function FindSheet({ id }: { id: string }) {
  const { finds } = useKeep();
  const { days } = useHistory();
  const day = finds.find((find) => find.id === id)?.day;
  useEffect(() => speak({ type: 'sound', name: 'find' }), [id]);
  return (
    <View style={styles.sheet}>
      <View style={styles.large}><FindPicture id={id} size={140} /></View>
      <T as="h1" centre>{nameOfFind(id)}</T>
      <T centre style={styles.says}>{FIND_WORDS[id].says}</T>
      {day ? <T as="small" soft centre>{w.on(day, days[days.length - 1].date)}</T> : null}
      <Quiet onPress={() => shell.sheet(null)} style={styles.close}>{w.close}</Quiet>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { marginHorizontal: -SIDE, flexGrow: 0 },
  cards: { paddingHorizontal: SIDE, gap: 10 },
  card: { width: 88, height: 88, borderRadius: ROUND, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  none: { borderRadius: ROUND, backgroundColor: C.card, padding: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: '4%', rowGap: 14 },
  one: { width: '22%', gap: 5 },
  square: { aspectRatio: 1, borderRadius: 18, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  empty: { backgroundColor: 'transparent', borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.line },
  sheet: { alignItems: 'center', gap: 6 },
  large: { width: 188, height: 188, borderRadius: ROUND, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  says: { maxWidth: 320 },
  close: { alignSelf: 'stretch', marginTop: 14 },
});
