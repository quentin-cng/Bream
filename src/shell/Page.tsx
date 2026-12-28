import { useEffect, useRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Round } from '../look/Press';
import { T } from '../look/T';
import { C, SIDE, WIDEST } from '../look/theme';
import { Example } from '../places/Example';
import { usePhase } from '../walk/use';
import { words } from '../words';
import { useRoom } from './room';
import { shell, useShell } from './state';

/** The round button that leads back. */
export function Back({ onPress = shell.close }: { onPress?(): void }) {
  return <Round icon="caret-left" label={words.back} onPress={onPress} />;
}

/** A page over a place: the way back stays in reach while it is scrolled, its name does not. `example`: it shows made-up numbers. */
export function Page({ title, beside, example, foot, children }: { title: string; beside?: ReactNode; example?: boolean; foot?: ReactNode; children: ReactNode }) {
  const { top, bottom } = useSafeAreaInsets();
  return (
    <View style={styles.page}>
      <View style={[styles.head, { paddingTop: Math.max(top, 14) + 2 }]}>
        <Back />
        <View style={styles.beside}>{example && <Example />}{beside}</View>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.all, { paddingBottom: foot ? 20 : bottom + 40 }]}>
        <T as="h1" style={styles.title}>{title}</T>
        {children}
      </ScrollView>
      {foot && <View style={[styles.foot, { paddingBottom: Math.max(bottom, 16) + 6 }]}>{foot}</View>}
    </View>
  );
}

/** A place of the bar: its name, and room under it for the bar. Asked for once more it goes back to its top. Without a title it says
 *  itself what it is. */
export function Place({ title, beside, example, open, scrolls = true, children, style }: {
  title?: string; beside?: ReactNode; example?: boolean; open: boolean; scrolls?: boolean; children: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const { head, bar } = useRoom();
  const { top } = useSafeAreaInsets();
  const { tops } = useShell();
  const walking = usePhase() !== 'none'; // its strip lies over the bar
  const list = useRef<ScrollView>(null);
  const was = useRef(tops);
  useEffect(() => {
    if (open && was.current !== tops) list.current?.scrollTo({ y: 0, animated: true });
    was.current = tops;
  }, [open, tops]);
  return (
    <>
    <ScrollView ref={list} style={styles.page} scrollEnabled={scrolls} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.all, { paddingTop: head + 4, paddingBottom: bar + (walking ? 98 : 66) }, style]}>
      {title !== undefined && (
        <View style={styles.name}>
          <T as="h1" style={styles.fits}>{title}</T>
          <View style={styles.beside}>{example && <Example />}{beside}</View>
        </View>
      )}
      {children}
    </ScrollView>
    <View pointerEvents="none" style={[styles.clock, { height: top }]} />
    </>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.page },
  clock: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: C.page }, // what is scrolled never runs under the time
  all: { paddingHorizontal: SIDE, width: '100%', maxWidth: WIDEST + 2 * SIDE, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SIDE - 2, paddingBottom: 6 },
  beside: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { marginTop: 8, marginBottom: 14 },
  name: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44, marginBottom: 12 },
  fits: { flexShrink: 1 },
  foot: { paddingHorizontal: SIDE, paddingTop: 10, gap: 10, width: '100%', maxWidth: WIDEST + 2 * SIDE, alignSelf: 'center' },
});
