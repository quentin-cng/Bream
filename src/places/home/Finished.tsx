import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { useIsland } from '../../game/island';
import { painted, type Painted } from '../../game/painted';
import { useWaiting } from '../../game/useWaiting';
import { Go, Quiet } from '../../look/Press';
import { Badge } from '../../look/Sign';
import { T } from '../../look/T';
import { C } from '../../look/theme';
import { shell } from '../../shell/state';
import { words } from '../../words';
import { nameOf } from '../album/folk';

const w = words.home.painted;

/** A drawing became whole while one was on the first screen: what it is, who moves in, and the next one to choose. */
export function Finished({ id, who }: Painted) {
  const { state } = useIsland();
  const { next } = useWaiting();
  useEffect(() => painted.seen, []);
  const free = next === null && (state?.places ?? 0) > 0;
  return (
    <View style={styles.all}>
      <Badge of="paint-brush" colour="#ffffff" ground={C.green} size={64} />
      <T as="h1" centre>{w.head(id)}</T>
      {who && <T centre soft>{w.moves(nameOf(who))}</T>}
      <Go onPress={shell.enter} style={styles.go}>{free ? w.next : w.look}</Go>
      <Quiet onPress={() => shell.sheet(null)} style={styles.later}>{w.later}</Quiet>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { alignItems: 'center', gap: 8, paddingTop: 6 },
  go: { alignSelf: 'stretch', marginTop: 12 },
  later: { alignSelf: 'stretch' },
});
