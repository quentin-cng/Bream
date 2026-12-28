import { requireNativeModule } from 'expo';
import { useLayoutEffect } from 'react';

const native = requireNativeModule<{ clock(light: boolean): void }>('BreamIsland');

/** The phone's clock is white over an evening sky and in the game, else black. React Native's StatusBar cannot do it here: the app's first
 *  controller decides (AppDelegate.swift), and asks the island's module. */
export function useClock(light: boolean) {
  useLayoutEffect(() => native.clock(light), [light]);
}
