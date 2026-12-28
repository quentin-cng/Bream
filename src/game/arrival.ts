// What came in while the app was not looked at (arrivalStore.ts). Taking this file in starts it.
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { keep } from '../keep';
import { source } from '../walk/source';
import { createArrival } from './arrivalStore';
import { island } from './island';

export const arrival = createArrival({
  keep,
  book: () => { const { state } = island.get(); return state?.linked ? state.book : null; },
  since: source.since,
  app: AppState,
});

export const useArrival = () => useSyncExternalStore(arrival.subscribe, arrival.get, arrival.get);
