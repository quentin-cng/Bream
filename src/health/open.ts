// The phone's own health app. open.android.ts is Android's.
import { Linking } from 'react-native';

export const openHealth = () => { Linking.openURL('x-apple-health://').catch(() => {}); };

export const installHealth = () => {}; // Apple's is part of every iPhone: nothing asks for it (source.toInstall)
