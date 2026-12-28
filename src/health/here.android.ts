import { requireOptionalNativeModule } from 'expo';
import { AppState } from 'react-native';
import * as library from 'react-native-health-connect';

import { healthConnect, type Beside } from './healthConnect';

export const source = healthConnect(library, AppState, requireOptionalNativeModule<Beside>('BreamPhone') ?? undefined);
