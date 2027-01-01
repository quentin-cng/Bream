// Before one's island is sent: the picture exactly as it goes, with or without the steps, and « Envoyer ».
import { createElement, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type Svg from 'react-native-svg';

import { useIsland } from '../../game/island';
import { useHistory } from '../../health/history';
import { keep, useKeep } from '../../keep';
import { Row, Rows, Switch } from '../../look/Card';
import { Go } from '../../look/Press';
import { T } from '../../look/T';
import { SIDE, WIDEST } from '../../look/theme';
import { phone } from '../../phone';
import { cardName, pack, paintedOn, tellsSteps, toldSteps, withOwn } from '../../rules/card';
import { Page } from '../../shell/Page';
import { words } from '../../words';
import { CardArt, rounded, title, type Face } from './CardArt';
import { cardPng } from './picture';

const w = words.friends;

export function Send() {
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const { days, example } = useHistory();
  const { name, gentle, postcard } = useKeep();
  const { state, picture } = useIsland();
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const drawing = useRef<Svg>(null);

  const today = days[days.length - 1].date;
  const told = toldSteps(days, today);
  const withSteps = tellsSteps(postcard, gentle);
  const steps = withSteps ? told : null;
  const face: Face | null = picture && state
    ? {
      name: cardName(name), steps, painted: paintedOn(state.pieces), island: picture, example,
      code: pack({ day: today, steps: steps?.steps ?? null, hello: 0, name, isle: state.isle, pieces: [...state.pieces].sort((a, b) => a.order - b.order) }),
    }
    : null;
  // As large as leaves the switch and the button in sight.
  const wide = Math.max(180, Math.min(width - 2 * SIDE, WIDEST, Math.floor((height - top - bottom - 290) / 1.5)));

  // Kept as soon as it is seen: a picture that is saved by holding it says nothing to the app.
  const code = face?.code;
  useEffect(() => {
    if (!code) return;
    const card = keep.get().postcard;
    const mine = withOwn(card.mine, code);
    if (mine !== card.mine) keep.set({ postcard: { ...card, mine } });
  }, [code]);

  const send = async () => {
    setSending(true);
    setFailed(false);
    try {
      const sent = await phone.share([{ name: 'mon-ile-bream.png', type: 'image/png', base64: await cardPng(drawing.current!) }]);
      // The day of the first card sent: it is one of the Album's stamps.
      if (sent && !keep.get().seen['card-sent']) keep.set({ seen: { ...keep.get().seen, 'card-sent': today } });
    } catch (error) {
      console.warn('The card could not be sent', error);
      setFailed(true);
    }
    setSending(false);
  };

  return (
    <Page
      title={w.sendTitle}
      foot={face && phone.can.share ? (
        <>
          {failed && <T as="small" soft centre accessibilityLiveRegion="polite">{w.notSent}</T>}
          <Go icon="share-fat" disabled={sending} onPress={() => { void send(); }}>{sending ? w.sending : w.send}</Go>
        </>
      ) : undefined}
    >
      {face ? (
        <>
          <View style={styles.middle}>
            <View>
              <CardArt
                ref={drawing} width={wide} face={face}
                label={[title(face.name), steps && `${w.count(steps.steps)} ${w.steps[steps.of]}`, face.painted > 0 && `${face.painted} ${w.painted(face.painted)}`].filter(Boolean).join(', ')}
              />
              {Platform.OS === 'web' && !phone.can.share && <Held face={face} drawing={drawing} radius={rounded(wide)} />}
            </View>
          </View>
          {!phone.can.share && <T soft centre style={styles.hold}>{w.hold}</T>}
          {told && (
            <Rows style={styles.choice}>
              <Row first name={w.withSteps}>
                <Switch label={w.withSteps} on={withSteps} onChange={(on) => keep.set({ postcard: { ...keep.get().postcard, [gentle ? 'gentle' : 'steps']: on } })} />
              </Row>
            </Rows>
          )}
        </>
      ) : <T soft centre style={styles.hold}>{w.notYet}</T>}
    </Page>
  );
}

// In a walled-off frame neither sharing nor saving a file works (phone.can.share is false). There the card lies on the page as a real
// picture too: held down, it can be saved.
function Held({ face, drawing, radius }: { face: Face; drawing: { current: Svg | null }; radius: number }) {
  const [drawn, setDrawn] = useState<{ of: string; uri: string } | null>(null);
  const of = `${face.code} ${face.example} ${face.island.uri}`;
  useEffect(() => {
    let stale = false;
    const later = setTimeout(() => {
      cardPng(drawing.current!).then(
        (png) => { if (!stale) setDrawn({ of, uri: `data:image/png;base64,${png}` }); },
        (error) => console.warn('The card could not be made into a picture', error),
      );
    }, 400); // not for every turn of the switch
    return () => { stale = true; clearTimeout(later); };
  }, [of, drawing]);
  if (drawn?.of !== of) return null;
  return createElement('img', { src: drawn.uri, alt: '', style: { position: 'absolute', inset: 0, width: '100%', height: '100%', borderRadius: radius, WebkitTouchCallout: 'default', userSelect: 'auto' } });
}

const styles = StyleSheet.create({
  middle: { alignItems: 'center' },
  hold: { marginTop: 14 },
  choice: { marginTop: 16 },
});
