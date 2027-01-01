// What is seen of Bream outside of it: the widgets (ios/BreamWidget) and the card of a walk on the lock screen (modules/bream-walk).
// Taking this file in starts it: the shell does. Where the phone has neither, nothing happens.
import { requireOptionalNativeModule } from 'expo';
import { AppState, Image, type ImageSourcePropType } from 'react-native';

import { island } from '../game/island';
import { stillOf } from '../game/still';
import { PRICES } from '../game/useWaiting';
import { history } from '../health/history';
import { keep } from '../keep';
import { pictureHere } from '../places/drawings/here';
import { todayOf, type Today } from '../rules/widget';
import { walker } from '../walk/here';
import { source } from '../walk/source';
import { walks } from '../walk/walks';
import { words } from '../words';

type Widget = { today?(json: string, island: string | null, drawing: string | null): Promise<void> }; // a build without it has no such function
type Card = { show?(what: { name: string | null; target: number | null; picture: string | null; gentle: boolean; words: Record<string, string> }): Promise<void> };

const widget = requireOptionalNativeModule<Widget>('BreamPhone');
const card = requireOptionalNativeModule<Card>('BreamWalk');
const told = { widget: words.widget, gentle: words.home.gentle, name: words.home.pill.name };
const uri = (picture: ImageSourcePropType) => Image.resolveAssetSource(picture).uri;

async function today(): Promise<Today | null> {
  const { state } = island.get();
  const since = state?.linked ? state.book?.since : undefined;
  const total = since === undefined ? null : await source.since(since);
  const { goals, gentle } = keep.get();
  return todayOf({ now: Date.now(), history: history.get(), goals, gentle, island: state, total, prices: PRICES, words: told });
}

function still(): string | null {
  const picture = stillOf(island.get());
  return picture ? uri(picture.source) : null;
}

let written = '';
let later: ReturnType<typeof setTimeout> | undefined;
let last = Promise.resolve(); // one after the other: an older day must not be written over a newer one

// Written only when something of it is another: each writing wakes the widgets.
async function write() {
  const now = await today();
  if (!now) return;
  const drawing = now.drawing ? uri(pictureHere(now.drawing.id)) : null;
  const picture = still();
  const next = JSON.stringify([{ ...now, at: 0 }, picture]);
  if (next === written) return;
  await widget!.today!(JSON.stringify(now), picture, drawing);
  written = next;
}

const failed = (error: unknown) => console.warn('Bream could not tell its widget', error);

function tell() {
  clearTimeout(later);
  later = undefined;
  last = last.then(write).catch(failed);
}

if (widget?.today) {
  // Out of sight the phone gives the widgets only so many turns a day: what stands as the app is left is told, and after that only the
  // picture that the island makes of itself as one leaves.
  let picture = still();
  const soon = () => {
    const before = picture;
    picture = still();
    if (AppState.currentState === 'active') later ??= setTimeout(tell, 500);
    else if (picture !== before) tell();
  };
  history.subscribe(soon);
  keep.subscribe(soon); // the island as it is and its pictures lie in the save
  AppState.addEventListener('change', (state) => { if (state === 'active') soon(); else if (later !== undefined) tell(); });
  soon();
}

if (card?.show) {
  let shown = 0;
  // Once a walk: what it is for. From there on the walker keeps the card by itself.
  const show = async () => {
    const { phase, start } = walker.get();
    const { aim, ended } = walks.get();
    if (phase === 'none' || start === shown || ended) return;
    shown = start;
    const id = aim?.piece ?? (await today())?.drawing?.id;
    const { unit, of, at } = words.widget;
    await card.show!({
      name: id ? words.home.pill.name(id) : null,
      target: aim?.steps ?? null,
      picture: id ? uri(pictureHere(id)) : still(),
      gentle: keep.get().gentle,
      words: { unit, of, at, paused: words.walk.paused },
    });
  };
  const look = () => { void show().catch(failed); };
  walker.watch(look);
  look();
}
