// What screens read of walking: one history for the whole app.
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { source } from '../walk/source';
import { createHistory } from './historyStore';
import { shelf } from './shelf';

export type { History } from './historyStore';

/** For code outside React: get, subscribe, refresh, watchWhile. */
export const history = createHistory(source, shelf, AppState);

export const refresh = () => history.refresh();

export const useHistory = () => useSyncExternalStore(history.subscribe, history.get, history.get);

/** Steps of the 24 hours of a day, null where there is nothing to see or nothing yet. */
export function useHours(day: string): (number | null)[] {
  const { at } = useHistory();
  useEffect(() => { void history.askHours(day); }, [day, at]);
  const read = () => history.hours(day);
  return useSyncExternalStore(history.subscribe, read, read);
}
