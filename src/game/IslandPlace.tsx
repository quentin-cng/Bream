import { useEffect, useEffectEvent, useRef } from 'react';
import { StyleSheet } from 'react-native';

import { history } from '../health/history';
import { openHealth } from '../health/open';
import { keep, useKeep } from '../keep';
import { phone } from '../phone';
import { hearRead } from '../places/friends/read';
import { brought } from '../rules/brought';
import type { Room } from '../shell/room';
import { shell } from '../shell/state';
import { source } from '../walk/source';
import { usePhase } from '../walk/use';
import { walks } from '../walk/walks';
import { answerIsland } from './answerIsland';
import { island } from './island';
import { IslandView, type IslandHandle } from './IslandView';
import { painted } from './painted';
import { speak, speakThrough } from './speak';
import { PRICES } from './useWaiting';

/** home: alone, all of it, above the first screen. walk: alone, on its legs, and close by in a pause. over: the same after it, all of it. island: the game. covered: behind a
 *  screen that hides it. */
export type Scene = 'home' | 'walk' | 'over' | 'island' | 'covered';

const SLIDE = 400; // so long a screen may take to cover it
const BEAT = 2000; // while one walks it hears of the steps that often

/** Above what a walk was: close by the drawing it painted, whose colour runs in once more, if it is known how that began. */
function after(hangs: Room['over']) {
  const drawing = brought(island.get().state?.pieces ?? [], walks.get().aim?.paint, PRICES);
  const show = { type: 'show' as const, ...hangs };
  return drawing && drawing.from !== null ? { ...show, near: true, again: { order: drawing.order, paint: drawing.from } } : show;
}

/** The one island of the app. It is made once; what changes is how much of it is seen. Covered it stands still. */
export function IslandPlace({ scene, room, onStands }: { scene: Scene; room: Room; onStands(stands: boolean): void }) {
  const view = useRef<IslandHandle>(null);

  useEffect(() => { speakThrough(view.current); return () => speakThrough(null); }, []);

  const on = usePhase() === 'on';
  const strolls = scene === 'walk' && on;
  const place = useEffectEvent(() => {
    if (scene === 'island') speak({ type: 'enter', numbers: !keep.get().gentle });
    else if (scene === 'covered') speak({ type: 'leave' });
    else if (scene === 'over') speak(after(room.over));
    else speak(scene === 'walk' ? { type: 'show', ...room.near, near: true, walks: on } : { type: 'show', ...room.island });
  });
  useEffect(() => {
    const later = setTimeout(place, scene === 'covered' ? SLIDE : 0);
    return () => clearTimeout(later);
  }, [scene, room, strolls]);

  const { sounds } = useKeep();
  const tellSounds = useEffectEvent(() => speak({ type: 'sounds', on: sounds.on, air: sounds.air, steps: sounds.steps }));
  useEffect(() => { tellSounds(); }, [sounds]);

  // The page asks by itself four times a minute. During a walk its drawing is painted before one's eyes.
  const walking = on && scene !== 'covered';
  const tellSteps = useEffectEvent(async () => {
    const since = island.get().state?.book?.since;
    const answer = since === undefined ? null : await answerIsland({ type: 'steps', since }, source, history.learn);
    if (answer) view.current?.tell(answer);
  });
  useEffect(() => { if (scene === 'over') void tellSteps(); }, [scene]); // the walk's last steps, without waiting
  useEffect(() => {
    if (!walking) return undefined;
    const beat = setInterval(() => { void tellSteps(); }, BEAT);
    return () => clearInterval(beat);
  }, [walking]);

  const hear = useEffectEvent(async (message: { type: string; [key: string]: unknown }) => {
    // The phone has ended the page: until it stands once more, its picture is there again.
    if (message.type === 'gone') { onStands(false); return; }
    if (message.type === 'island') painted.hear(message.island, scene !== 'island');
    island.hear(message);
    hearRead(message);
    if (message.type === 'there') onStands(true);
    if (message.type === 'back') { shell.leave(); return; }
    if (message.type === 'openHealth') { openHealth(); return; } // on Android the view does it itself
    if (message.type === 'film') { await phone.share([{ name: 'mon-ile-bream.mp4', type: 'video/mp4', file: message.file as string | Blob }]); return; }
    // The first thing a page asks, one that was loaded anew too: it does not know yet what is to be seen of it.
    if (message.type === 'health') { onStands(false); tellSounds(); place(); }
    const answer = await answerIsland(message as never, source, history.learn);
    if (answer) view.current?.tell(answer);
    if (message.type === 'connect') void history.anew();
  });

  return (
    <IslandView
      ref={view}
      open={scene !== 'covered'}
      front={scene === 'island'}
      hear={(message) => { hear(message).catch((error) => console.warn('The island asked in vain', error)); }}
      style={StyleSheet.absoluteFill}
    />
  );
}
