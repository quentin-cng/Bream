import { useRef } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { Card } from '../../look/Card';
import { T } from '../../look/T';
import { words } from '../../words';
import { pictureHere } from '../drawings/here';

const w = words.home.back;

/** For whoever comes back after days away. It does not say how long it was: nothing is lost, and what they walked meanwhile is on the island. */
export function Back({ steps, gentle, painting }: { steps: number; gentle: boolean; painting: string | null }) {
  const theirs = useRef(painting); // the drawing they went to: it may be whole in a moment
  theirs.current ??= painting;
  const picture = theirs.current && pictureHere(theirs.current);
  return (
    <Card style={styles.card}>
      {picture ? <Image source={picture} resizeMode="contain" style={styles.picture} accessible={false} alt="" /> : null}
      <View style={styles.words}>
        <T as="h2">{w.head}</T>
        <T as="small" soft>{steps < 1 ? w.none : gentle ? w.gentle : w.steps(steps)}</T>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, paddingVertical: 12 },
  picture: { width: 64, height: 64 },
  words: { flex: 1, minWidth: 0, gap: 1 },
});
