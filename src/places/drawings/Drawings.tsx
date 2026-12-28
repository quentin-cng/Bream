import { Image, ScrollView, StyleSheet } from 'react-native';

import { Heading, Press } from '../../look/Press';
import { C, ROUND, SIDE } from '../../look/theme';
import { shell } from '../../shell/state';
import { words } from '../../words';
import { All } from './All';
import { PICTURES } from './pictures';
import { DrawingSheet } from './Sheet';
import { CARDS } from './shelf';
import { nameOfPiece, useShelf } from './use';

const w = words.drawings;

/** The drawings one has painted, a row of them in Profil. */
export function Drawings() {
  const shelf = useShelf();
  if (!shelf) return null;
  return (
    <>
      <Heading more={w.count(shelf.painted.length, CARDS.length)} onMore={() => shell.open(<All />)}>{w.title}</Heading>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.row} contentContainerStyle={styles.cards}>
        {shelf.painted.map(({ id }) => (
          <Press key={id} accessibilityLabel={nameOfPiece(id)} onPress={() => shell.sheet(<DrawingSheet id={id} />)} style={styles.card}>
            <Image source={PICTURES[id]} fadeDuration={0} accessible={false} alt="" style={styles.picture} />
          </Press>
        ))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  // To the edges of the phone: a card that is cut there says that there are more.
  row: { marginHorizontal: -SIDE, flexGrow: 0 },
  cards: { paddingHorizontal: SIDE, gap: 10 },
  card: { width: 104, height: 104, borderRadius: ROUND, backgroundColor: C.card },
  picture: { width: 104, height: 104 },
});
