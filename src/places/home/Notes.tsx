import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { speak } from '../../game/speak';
import { Go, Quiet } from '../../look/Press';
import { T } from '../../look/T';
import { C, ROUND } from '../../look/theme';
import { shell } from '../../shell/state';
import { words } from '../../words';

const w = words.home.link;

/** Asks Health, through the island, whose book begins with it. Its page may still be coming: the button says that it was heard. */
export function Link() {
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    if (!asked) return undefined;
    const late = setTimeout(() => setAsked(false), 12000); // closed without an answer: once more
    return () => clearTimeout(late);
  }, [asked]);
  return (
    <View style={styles.link}>
      <T as="h1" centre>{w.head}</T>
      <T soft centre style={styles.why}>{w.text}</T>
      <Go icon="heart" disabled={asked} onPress={() => { setAsked(true); speak({ type: 'link' }); }}>{asked ? w.busy : w.key}</Go>
      <Quiet onPress={shell.enter}>{w.first}</Quiet>
    </View>
  );
}

/** Why there is no number, and what helps. */
export function Note({ head, text, action, onPress }: { head: string; text: string; action?: string; onPress?(): void }) {
  return (
    <View style={styles.note}>
      <T as="h2" centre>{head}</T>
      <T soft centre>{text}</T>
      {onPress && action && <Go onPress={onPress} style={styles.act}>{action}</Go>}
    </View>
  );
}

const styles = StyleSheet.create({
  link: { gap: 12, paddingTop: 4 },
  why: { marginBottom: 6, marginTop: -4 },
  note: { backgroundColor: C.card, borderRadius: ROUND, padding: 20, gap: 8, marginTop: 8 },
  act: { marginTop: 8 },
});
