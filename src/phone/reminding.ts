// The reminders of the app. Taking this file in starts them: the shell does.
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { history } from '../health/history';
import { keep } from '../keep';
import { shell } from '../shell/state';
import { phone } from '.';
import { createReminding } from './remindingStore';

export const reminding = createReminding(phone.remind, keep, history, AppState);

phone.remind.touched(() => shell.go('home'));

/** What the phone allows: the switch is on only with a yes. */
export const useMay = () => useSyncExternalStore(reminding.subscribe, reminding.may, reminding.may);
