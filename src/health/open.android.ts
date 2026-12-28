// Health Connect's own screen, and where it is had.
import { Linking } from 'react-native';
import { openHealthConnectSettings } from 'react-native-health-connect';

export const openHealth = () => { openHealthConnectSettings(); };

/** Its page in the Play Store; a phone without the Store shows it in the browser. */
export const installHealth = () => {
  const page = 'details?id=com.google.android.apps.healthdata';
  Linking.openURL(`market://${page}`).catch(() => Linking.openURL(`https://play.google.com/store/apps/${page}`).catch(() => {}));
};
