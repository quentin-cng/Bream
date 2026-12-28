// The app's own save: keep.get(), keep.set(change), useKeep(), keep.erase().
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { dayOf } from '../rules/day';
import { disk } from './disk';
import { createKeep } from './store';

export type { Goal, Save } from './save';

export const keep = createKeep(disk, () => dayOf(new Date()));

// What is gathered is written before the app is out of sight: it may never come back.
AppState.addEventListener('change', (state) => { if (state !== 'active') keep.flush(); });

export const useKeep = () => useSyncExternalStore(keep.subscribe, keep.get, keep.get);
