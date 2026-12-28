import { FIRST_ISLAND } from './firstIsland';
import type { LastIsland } from './islandStore';

/** What stands for the island where it is not alive: its own picture, or as long as nothing was placed on it the one with which every island
 *  begins. null: it is another one by now and has not given its picture yet. */
export function stillOf({ state, picture }: LastIsland) {
  if (picture) return { ...picture, source: { uri: picture.uri } };
  return state?.seen ? null : FIRST_ISLAND;
}
