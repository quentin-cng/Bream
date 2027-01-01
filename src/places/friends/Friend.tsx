// A friend's island: its picture, the day it came, and the walk on it.
import { useEffect, useState } from 'react';
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';

import { cardPictures } from '../../cards';
import { speak } from '../../game/speak';
import { useKeep, type Save } from '../../keep';
import { Go, Quiet } from '../../look/Press';
import { Sign } from '../../look/Sign';
import { T } from '../../look/T';
import { C, SIDE, SKY, gradient } from '../../look/theme';
import { dayName } from '../../numbers';
import { unpack, type Postcard } from '../../rules/card';
import { dayOf } from '../../rules/day';
import { Page } from '../../shell/Page';
import { shell, useShell } from '../../shell/state';
import { words } from '../../words';
import { putAway } from './received';

const w = words.friends;

/** What the code of a kept card says; null when this Bream cannot tell. */
export function said(card: Save['cards'][number]): Postcard | null {
  const read = unpack(card.text);
  return read === 'newer' ? null : read;
}

// ------------------------------------------------------------------ the walk

// The card whose island the page shows, until one is back from it.
let visiting: string | null = null;
let goingHome: ReturnType<typeof setTimeout> | undefined;

// « 26 déc. »: dayName says a day this way when the « today » it is given lies before it in its year.
const shortDay = (day: string) => dayName(day, `${day.slice(0, 4)}-00-00`);

function walkAround(id: string, post: Postcard) {
  clearTimeout(goingHome);
  visiting = id;
  speak({ type: 'visit', island: { isle: post.isle, pieces: post.pieces }, title: `${w.island(post.name)}\u00a0· ${shortDay(post.day)}` });
  shell.enter(); // it takes all pages away
}

/** Back from a friend's island: to the page one came from, and the island is one's own again. */
export function useBackFromVisit() {
  const { island } = useShell();
  useEffect(() => {
    if (island || visiting === null) return;
    const id = visiting;
    visiting = null;
    const { place, walk } = shell.get();
    if (place === 'friends' && !walk) shell.open(<Friend id={id} />);
    goingHome = setTimeout(() => speak({ type: 'home' }), 360); // when the papers lie over the island again (Shell: BACK)
  }, [island]);
}

// ------------------------------------------------------------------ the page

const SHOWN = 360; // the widest, in points: the picture that is kept has 720 pixels at most (read.js)
// Where the island lies on a card of 1080 × 1620: from here, so high (CardArt).
const PART = { from: 360, high: 950 };

/** The picture of a card that came. alone: only the part with the island, without the words and numbers on it. */
export function Picture({ uri, width, alone }: { uri: string | null; width: number; alone?: boolean }) {
  return (
    <View style={[styles.picture, { width, height: (width * (alone ? PART.high : 1620)) / 1080, borderRadius: Math.min(22, width * 0.1) }]}>
      {uri
        ? <Image source={{ uri }} fadeDuration={0} accessible={false} alt="" style={{ position: 'absolute', top: alone ? (-width * PART.from) / 1080 : 0, width, height: width * 1.5 }} />
        : <View style={[styles.none, gradient(SKY.day)]}><Sign of="island" size={width * 0.3} colour="#ffffff" /></View>}
    </View>
  );
}

export function Friend({ id }: { id: string }) {
  const { width, height } = useWindowDimensions();
  const { cards, gentle } = useKeep();
  // As they were when the page opened: it still shows them while it goes, when they have been put away.
  const [card] = useState(() => cards.find((one) => one.id === id));
  const [uri] = useState(() => cardPictures.uri(id));
  if (!card) return <Page title={w.island('')}>{null}</Page>;
  const post = said(card);
  const came = w.came(card.day, dayOf(new Date()));
  const wide = Math.max(180, Math.min(width - 2 * SIDE, SHOWN, Math.floor((height - 340) / (gentle ? 0.9 : 1.5))));
  return (
    <Page
      title={w.island(post?.name ?? '')}
      foot={(
        <>
          {post && post.pieces.length > 0 && <Go onPress={() => walkAround(id, post)}>{w.walk}</Go>}
          <Quiet gone onPress={() => shell.sheet(<Remove id={id} />)} style={styles.remove}>{w.remove}</Quiet>
        </>
      )}
    >
      <T soft style={styles.came}>{came}</T>
      <View style={styles.middle} accessible accessibilityRole="image" accessibilityLabel={w.island(post?.name ?? '')}>
        {/* A friend's card may tell steps: without the numbers only its island is shown. */}
        <Picture uri={uri} width={wide} alone={gentle} />
      </View>
      {!post && <T soft centre style={styles.note}>{w.newer}</T>}
      {post && !post.pieces.length && <T soft centre style={styles.note}>{w.bare}</T>}
    </Page>
  );
}

function Remove({ id }: { id: string }) {
  return (
    <>
      <T as="h2" centre>{w.removeAsk}</T>
      <T soft centre>{w.removeWhy}</T>
      <Quiet onPress={() => shell.sheet(null)}>{w.keep}</Quiet>
      <Quiet gone onPress={() => { shell.sheet(null); shell.close(); putAway(id); }}>{w.removeYes}</Quiet>
    </>
  );
}

const styles = StyleSheet.create({
  picture: { overflow: 'hidden', borderWidth: 1, borderColor: C.line },
  none: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  came: { marginTop: -10, marginBottom: 14 },
  middle: { alignItems: 'center' },
  note: { marginTop: 14 },
  remove: { minHeight: 44, backgroundColor: 'transparent' },
});
