import { StyleSheet, View } from 'react-native';

import { T } from '../look/T';
import { C } from '../look/theme';
import { words } from '../words';

/** The mark of days that are made up. It stands on every screen that shows one, and only in a browser. */
export function Example({ onSky }: { onSky?: boolean }) {
  return <View style={[styles.mark, onSky && styles.sky]}><T as="tiny" strong style={styles.word}>{words.example}</T></View>;
}

const styles = StyleSheet.create({
  mark: { borderRadius: 9, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: C.gold.pale },
  sky: { backgroundColor: 'rgba(255, 243, 214, 0.92)' },
  word: { color: C.gold.words },
});
