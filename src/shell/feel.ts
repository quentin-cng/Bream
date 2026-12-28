/** A small knock under the finger; a phone that cannot stays silent. */
import { phone } from '../phone';

export type Knock = 'tick' | 'light' | 'done';

export const feel = (kind: Knock) => phone.feel(kind);
