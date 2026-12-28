// The kept walks of the app, a file of its own, newest first: walks.get(), walks.add(walk), walks.erase(), useWalks().
import { useSyncExternalStore } from 'react';

import { disk } from './disk';
import { createWalks } from './kept';

export const walks = createWalks(disk);

export const useWalks = () => useSyncExternalStore(walks.subscribe, walks.get, walks.get);
