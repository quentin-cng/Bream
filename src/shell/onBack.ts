import { BackHandler } from 'react-native';

/** One step back, asked for beside the app's own buttons: Android's button. Who listens last is asked first; false hands it on. */
export function onBack(does: () => boolean): () => void {
  const heard = BackHandler.addEventListener('hardwareBackPress', does);
  return () => heard.remove();
}
