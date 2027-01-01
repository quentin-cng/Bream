import { island } from '../../game/island';
import { pictureOf } from './pictures';

/** The small picture of a drawing as it looks on the island one is on. */
export const pictureHere = (id: string): number => pictureOf(id, island.get().state?.isle);
