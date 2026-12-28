import { requireOptionalNativeModule } from 'expo';

import { healthKit, type BreamHealth } from './healthKit';

export const source = healthKit(requireOptionalNativeModule<BreamHealth>('BreamHealth'));
