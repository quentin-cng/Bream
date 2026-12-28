import { requireOptionalNativeModule } from 'expo';

import { weighings } from './body';
import { phoneWalker, type BreamWalk } from './phoneWalker';

export const walker = phoneWalker(requireOptionalNativeModule<BreamWalk>('BreamWalk'), weighings);
