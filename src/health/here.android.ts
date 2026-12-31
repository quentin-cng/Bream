import { requireOptionalNativeModule } from 'expo';
import { AppState } from 'react-native';
import * as library from 'react-native-health-connect';

import { healthConnect, type Beside } from './healthConnect';
import { sparing } from './sparing';

export const source = sparing(healthConnect(library, AppState, requireOptionalNativeModule<Beside>('BreamPhone') ?? undefined), AppState);
