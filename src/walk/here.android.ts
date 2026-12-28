// Android's walker through modules/bream-walk. Its permissions are asked for here, when a walk begins, and a kept walk goes into
// Health Connect from here.
import { requireOptionalNativeModule } from 'expo';
import { PermissionsAndroid, Platform } from 'react-native';
import * as library from 'react-native-health-connect';

import { keep } from '../keep';
import { shell } from '../shell/state';
import { words } from '../words';
import { weighings } from './body';
import { hourOf } from './facts';
import { phoneWalker, type BreamWalk } from './phoneWalker';
import { walks } from './walks';
import { writeWalk, type Insert } from './workout';

type Native = Pick<BreamWalk, 'read' | 'pause' | 'resume' | 'end' | 'brisk' | 'drop'> & {
  begin(withPlace: boolean, quiet: boolean): Promise<void>;
  write: Insert;
  addListener(event: 'onChange' | 'onShow', listener: () => void): { remove(): void };
};

const native = requireOptionalNativeModule<Native>('BreamWalk');

// In one go, and the phone asks nothing that was answered. « No » leaves a walk that counts its time, and what it may.
async function ask(withPlace: boolean) {
  const { ACTIVITY_RECOGNITION, POST_NOTIFICATIONS, ACCESS_FINE_LOCATION, ACCESS_COARSE_LOCATION } = PermissionsAndroid.PERMISSIONS;
  const version = Number(Platform.Version);
  const wanted = [
    ...(version >= 29 ? [ACTIVITY_RECOGNITION] : []),
    ...(version >= 33 ? [POST_NOTIFICATIONS] : []),
    ...(withPlace ? [ACCESS_FINE_LOCATION, ACCESS_COARSE_LOCATION] : []),
  ];
  try {
    if (wanted.length) await PermissionsAndroid.requestMultiple(wanted);
  } catch (error) {
    console.warn('Bream could not ask for what a walk uses', error);
  }
}

export const walker = phoneWalker(native && {
  read: () => native.read(),
  async begin(withPlace) {
    await ask(withPlace);
    await native.begin(withPlace, keep.get().gentle);
  },
  pause: () => native.pause(),
  resume: () => native.resume(),
  end: () => native.end(),
  brisk: () => native.brisk(),
  drop: () => native.drop(),
  save: (walk) => writeWalk(library, native.write, walk, words.walk.names[hourOf(walk.start)], walks.askHealth),
  addListener: (event, listener) => native.addListener(event, listener),
}, weighings);

// The notification of the walk was touched while the app was there.
native?.addListener('onShow', () => shell.walk(true));
