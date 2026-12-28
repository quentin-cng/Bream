import { useLayoutEffect } from 'react';
import { StatusBar } from 'react-native';

/** The phone's clock is white over an evening sky and in the game, else black. In a browser there is none. */
export function useClock(light: boolean) {
  useLayoutEffect(() => StatusBar.setBarStyle(light ? 'light-content' : 'dark-content'), [light]);
}
