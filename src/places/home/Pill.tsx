import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { arrival } from '../../game/arrival';
import { useIsland } from '../../game/island';
import { PRICES, type Waiting } from '../../game/useWaiting';
import { useCalm } from '../../look/calm';
import { Press } from '../../look/Press';
import { Ring } from '../../look/Ring';
import { Sign } from '../../look/Sign';
import { T } from '../../look/T';
import { C, LIFT } from '../../look/theme';
import { shell } from '../../shell/state';
import { words } from '../../words';

const w = words.home.pill;

const READ = 3600; // ms: so long it says what came in

/**
 * What is being painted and how far it is, under the island; or that there is nothing to paint. It leads in. When the app was just opened
 * it first says how many steps came in (`came`) since the last time, while its ring fills with them.
 */
export function Pill({ waiting: { next }, gentle, came }: { waiting: Waiting; gentle: boolean; came: number }) {
  const { state } = useIsland();
  const there = state !== null;
  useEffect(() => {
    if (!came || !there) return undefined;
    const read = setTimeout(arrival.told, READ);
    return () => clearTimeout(read);
  }, [came, there]);
  if (!state) return null; // the page of the island has not told yet
  const piece = next && state.pieces.find(({ id }) => id === next.id);
  const full = !next && state.places <= 0;
  const news = came > 0 && !gentle;
  const [head, rest] = news ? [w.came(came), w.since] : next
    ? [next.finishes ? w.name(next.id) : w.paint(next.id), gentle ? '' : next.finishes ? w.soon : w.still(next.id, next.missing)]
    : [full ? w.all : w.choose, !full && state.bank >= 1 && !gentle ? w.spare(state.bank) : ''];
  return (
    <Press accessibilityLabel={`${head} ${rest}. ${words.bar.enter}`} onPress={shell.enter} style={styles.pill}>
      {next && piece
        ? <Ring share={1 - next.missing / PRICES[next.id]} size={22} />
        : <Sign of={full ? 'check-circle' : 'sparkle'} size={20} colour={full ? C.green : C.gold.sign} />}
      <Comes key={String(news)}><Both head={head} rest={rest} colour={news ? C.steps.words : undefined} /></Comes>
      <Sign of="caret-right" size={13} colour={C.faint} bold />
    </Press>
  );
}

/** New words come up softly in the place of the old ones. */
function Comes({ children }: { children: ReactNode }) {
  const calm = useCalm();
  const seen = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(seen, { toValue: 1, duration: calm ? 0 : 260, useNativeDriver: true }).start(); }, [seen, calm]);
  return <Animated.View style={[styles.comes, { opacity: seen }]}>{children}</Animated.View>;
}

/** What it is and how far: side by side, or one below the other where the phone is narrow or the letters are large. */
export const Both = ({ head, rest, colour }: { head: string; rest: string; colour?: string }) => (
  <View style={styles.both}>
    <T as="small" strong colour={colour} numberOfLines={1} maxFontSizeMultiplier={1.3} style={styles.word}>{head}</T>
    {rest !== '' && <T as="small" soft numberOfLines={1} maxFontSizeMultiplier={1.3} style={styles.word}>{rest}</T>}
  </View>
);

const styles = StyleSheet.create({
  pill: { maxWidth: '100%', minHeight: 36, borderRadius: 18, paddingLeft: 7, paddingRight: 12, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#ffffff', boxShadow: LIFT },
  comes: { flexShrink: 1 },
  both: { flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, paddingVertical: 4 },
  word: { fontSize: 14.5 },
});
