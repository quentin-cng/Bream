// How the rest of the app speaks to the island. What is said before its page is there waits in the view.
import type { IslandHandle } from './islandViewProps';
import type { ToIsland } from './messages';

let view: IslandHandle | null = null;
let early: ToIsland[] = [];

export const speak = (message: ToIsland) => { if (view) view.tell(message); else early.push(message); };

export const speakThrough = (to: IslandHandle | null) => {
  view = to;
  if (view) { early.forEach((message) => view!.tell(message)); early = []; }
};
