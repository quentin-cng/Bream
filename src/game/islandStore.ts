// The last known state of the island and its pictures, over the app's save and whatever holds the pictures (pictureFile.ts, pictureFile.web.ts).
import { islandState, liesOf, type Save, type Shot } from '../keep/save';
import type { IslandState } from './messages';

export type IslandPicture = Shot & { uri: string };
export type LastIsland = { state: IslandState | null; picture: IslandPicture | null };

export type Pictures = {
  keep(at: number, data: string): void; // data: a PNG as a data: address
  uri(at: number): string | null; // what a screen can show; null: it is not there
  forget(but?: number[]): void; // all pictures but those
};

type Keep = { get(): Save; set(change: Partial<Save>): void; subscribe(listener: () => void): () => void; flush(): void };

/** evening: whether it falls on an island with these pieces at that moment, as the page will say. */
export function createIsland(
  keep: Keep, pictures: Pictures, now: () => number = Date.now, evening: (pieces: { id: string; order: number }[], at: Date) => boolean = () => false,
) {
  let last: LastIsland | null = null;
  let from: { island: Save['island']; shots: Save['shots'] } | null = null;
  let spoken = false; // the page has told of its island in this run: until then the save is of another hour

  // The same object as long as nothing of the island changed: whoever shows it is not painted again for the rest of the save.
  const get = (): LastIsland => {
    const { island, shots } = keep.get();
    if (last && from?.island === island && from.shots === shots) return last;
    from = { island, shots };
    const state = island && !spoken ? { ...island, evening: evening([island, ...Object.values(island.isles ?? {})].flatMap(({ pieces, shelf = [] }) => [...pieces, ...shelf]), new Date(now())) } : island;
    const there = shots.flatMap((shot) => { const uri = pictures.uri(shot.at); return uri ? [{ ...shot, uri }] : []; });
    last = { state, picture: there.find((shot) => shot.evening === state?.evening) ?? there[0] ?? null };
    return last;
  };

  return {
    /** Its state, and its picture: the one in the light of that state, if there is one. */
    get,
    subscribe: keep.subscribe,
    /** Takes the messages `island` and `picture` of the page and lets all others be. */
    hear(message: { type: string; [key: string]: unknown }) {
      if (message.type === 'island') {
        const state = islandState(message.island);
        if (!state) return;
        spoken = true;
        keep.set({ island: state });
      }
      if (message.type === 'picture') {
        const { uri, w, h } = message;
        if (typeof uri !== 'string' || !uri.startsWith('data:image/png;base64,') || !(Number(w) > 0) || !(Number(h) > 0)) return;
        const { shots } = keep.get();
        // A new name each time: React Native goes on showing the old picture of a file it knows.
        const at = Math.max(now(), ...shots.map((shot) => shot.at + 1));
        try { pictures.keep(at, uri); } catch (error) { console.warn('Bream could not keep the picture of the island', error); return; }
        const next: Shot = { at, w: Number(w), h: Number(h), evening: message.evening === true, lies: liesOf(message.lies) };
        const stay = [next, ...shots.filter((shot) => shot.evening !== next.evening)];
        keep.set({ shots: stay });
        keep.flush(); // the save names the new picture before the old one goes
        pictures.forget(stay.map((shot) => shot.at));
      }
    },
    forget() {
      pictures.forget();
      keep.set({ island: null, shots: [] });
      keep.flush();
    },
  };
}
