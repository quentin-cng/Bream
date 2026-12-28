import { requireOptionalNativeModule } from 'expo';

import { nativePhone, type BreamPhone } from './native';

export type { May, Phone, SharedFile } from './types';

export const phone = nativePhone(requireOptionalNativeModule<BreamPhone>('BreamPhone'));
