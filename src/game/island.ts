// What is known of the island without it: island.get(), island.hear(message), useIsland(), island.forget().
import { useSyncExternalStore } from 'react';

import '../../modules/bream-island/game/pieces.js';
import { keep } from '../keep';
import { eveningOn } from '../rules/dark';
import { createIsland } from './islandStore';
import { pictures } from './pictureFile';

export type { IslandPicture, LastIsland } from './islandStore';

const { PIECES } = globalThis as unknown as { PIECES: { id: string; steps: number; on?: string }[] };

export const island = createIsland(keep, pictures, Date.now, (pieces, at) => eveningOn(pieces, at, PIECES));

export const useIsland = () => useSyncExternalStore(island.subscribe, island.get, island.get);
