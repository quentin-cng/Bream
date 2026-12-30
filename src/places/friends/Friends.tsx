// « Amis »: one's own island to show as a picture, and the islands that friends have sent. A picture carries its island in a code: whoever
// opens it in Bream walks around it. No account, no server.
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';

import { cardPictures } from '../../cards';
import { useIsland } from '../../game/island';
import { stillOf } from '../../game/still';
import { keep, useKeep, type Save } from '../../keep';
import { Go, Press, Quiet } from '../../look/Press';
import { Sign } from '../../look/Sign';
import { T } from '../../look/T';
import { C, ROUND, SIDE, WIDEST, gradient } from '../../look/theme';
import { phone } from '../../phone';
import { isOwn, unpack } from '../../rules/card';
import { dayOf } from '../../rules/day';
import { Place } from '../../shell/Page';
import { shell } from '../../shell/state';
import { words } from '../../words';
import { Friend, Picture, said, useBackFromVisit } from './Friend';
import { readCard } from './read';
import { receive } from './received';
import { Send } from './Send';

const w = words.friends;

const NOON = 'linear-gradient(#d7e8f8, #f3f8fc)';
const DUSK = 'linear-gradient(#3f4579, #8783b4 55%, #ddd5ea)';

export function Friends({ open }: { open: boolean }) {
  const { width } = useWindowDimensions();
  const { cards } = useKeep();
  useBackFromVisit();
  const wide = Math.min(width - 2 * SIDE, WIDEST);
  const today = dayOf(new Date());
  return (
    <Place title={words.bar.friends} open={open}>
      <Own width={wide} />
      <T as="h2" style={styles.heading}>{cards.length ? w.islands : w.visit}</T>
      {!cards.length && (
        <View style={styles.how}>
          {w.how.map((step, i) => (
            <View key={step} style={styles.step}>
              <View style={styles.nth}><T as="small" strong colour={C.steps.words} maxFontSizeMultiplier={1.2}>{i + 1}</T></View>
              <T style={styles.says}>{step}</T>
            </View>
          ))}
        </View>
      )}
      {/* Over the islands, where one looks for it however many there are. */}
      {phone.can.pick && <Quiet icon="image" onPress={() => { void openOne(); }} style={styles.openOne}>{w.open}</Quiet>}
      {cards.length > 0 && (
        <View style={styles.cards}>
          {cards.map((card) => <Tile key={card.id} card={card} width={Math.floor((wide - 12) / 2)} today={today} />)}
        </View>
      )}
    </Place>
  );
}

// One's island alone in a soft sky; the rock under it goes down behind the button.
function Own({ width }: { width: number }) {
  const picture = stillOf(useIsland());
  const high = Math.min(290, Math.round(width * 0.72));
  return (
    <View style={[styles.own, gradient(picture?.evening ? DUSK : NOON)]}>
      <View style={{ height: high }}>
        {picture && (
          <Image
            source={picture.source} fadeDuration={0} resizeMode="contain" accessibilityLabel={w.yours} alt={w.yours}
            style={{ position: 'absolute', top: 12, width, height: high + 20 }}
          />
        )}
      </View>
      <Go icon="share-fat" onPress={() => shell.open(<Send />)} style={styles.show}>{w.show}</Go>
    </View>
  );
}

function Tile({ card, width, today }: { card: Save['cards'][number]; width: number; today: string }) {
  const name = said(card)?.name ?? '';
  const came = w.came(card.day, today);
  return (
    <Press accessibilityLabel={w.theirs(w.island(name), came)} onPress={() => shell.open(<Friend id={card.id} />)} style={{ width }}>
      <Picture uri={cardPictures.uri(card.id)} width={width} alone />
      <T as="h3" numberOfLines={1} style={styles.name}>{name || w.island('')}</T>
      <T as="tiny" soft numberOfLines={1}>{came}</T>
      <View style={styles.go}><T as="small" strong colour={C.steps.words}>{w.go}</T><Sign of="caret-right" size={12} colour={C.steps.words} bold /></View>
    </Press>
  );
}

// ------------------------------------------------------------------ opening a picture

let looking = false;

const say = (text: string) => shell.sheet(<Said text={text} />);

// A picture is chosen, the island's page reads its code, the island is kept and its page opens.
async function openOne() {
  if (looking) return;
  try {
    const picked = await phone.pick();
    if (picked === null) return;
    looking = true;
    shell.sheet(<T as="h3" centre style={styles.looking} accessibilityLiveRegion="polite">{w.looking}</T>);
    const found = await readCard(picked);
    const card = unpack(found.text);
    if (card === 'newer') say(w.newer);
    else if (!card) say(w.noCard);
    else if (isOwn(keep.get().postcard.mine, found.text!)) say(w.own);
    else shell.open(<Friend id={receive(found.text!, found.small)} />);
  } catch (error) {
    console.warn('The card could not be opened', error);
    say(w.unreadable);
  } finally {
    looking = false;
  }
}

function Said({ text }: { text: string }) {
  return (
    <>
      <T as="h3" centre style={styles.said} accessibilityLiveRegion="polite">{text}</T>
      <Go icon="image" onPress={() => { shell.sheet(null); void openOne(); }}>{w.another}</Go>
      <Quiet onPress={() => shell.sheet(null)}>{w.ok}</Quiet>
    </>
  );
}

const styles = StyleSheet.create({
  own: { borderRadius: ROUND, overflow: 'hidden', paddingBottom: 16 },
  show: { marginHorizontal: 16 },
  heading: { marginTop: 28, marginBottom: 10 },
  cards: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 18 },
  name: { marginTop: 8 },
  how: { gap: 12, marginBottom: 18 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nth: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: C.steps.pale },
  says: { flex: 1 },
  go: { marginTop: 4, flexDirection: 'row', alignItems: 'center', gap: 4 },
  openOne: { marginBottom: 18 },
  looking: { paddingVertical: 28 },
  said: { paddingBottom: 8 },
});
