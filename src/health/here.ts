// Anything that is no phone and no browser (the tests, in Node): there is no Health.
import { healthKit } from './healthKit';

export const source = healthKit(null);
