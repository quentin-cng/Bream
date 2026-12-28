// The reminders over what is handed in: planned anew whenever the app comes to the front, the flag is reached or the setting changes.
// reminding.ts is the one of the app.
import type { History } from '../health/historyStore';
import type { Save } from '../keep/save';
import { dayOf } from '../rules/day';
import { reached } from '../rules/goal';
import { planReminders } from '../rules/reminders';
import type { May, Phone } from './types';

type Keep = { get(): Save; set(change: Partial<Save>): void; subscribe(listener: () => void): unknown };
type Walking = { get(): History; subscribe(listener: () => void): unknown };
type App = { addEventListener(type: 'change', listener: (state: string) => void): unknown };

export function createReminding(remind: Phone['remind'], keep: Keep, history: Walking, app: App, now: () => number = Date.now) {
  let may: May = 'new';
  let planned: string | null = null;
  const listeners = new Set<() => void>();
  const failed = (error: unknown) => console.warn('Bream could not plan its reminders', error);

  const answered = (answer: May) => {
    may = answer;
    listeners.forEach((listener) => listener());
  };

  function plan() {
    const { reminder, goals, gentle } = keep.get();
    const { days } = history.get();
    const today = days[days.length - 1];
    const time = now();
    const reachedToday = today.date === dayOf(new Date(time)) && reached(today, goals) === true;
    const list = planReminders({ ...reminder, now: time, gentle, reachedToday });
    const text = JSON.stringify(list);
    if (text === planned) return; // the history tells of itself every 15 seconds
    planned = text;
    remind.plan(list).catch((error) => { planned = null; failed(error); });
  }

  // The app was opened: all anew, and what Settings allows may have changed.
  function open() {
    planned = null;
    plan();
    remind.may().then(answered, failed);
  }

  app.addEventListener('change', (state) => { if (state === 'active') open(); });
  keep.subscribe(plan);
  history.subscribe(plan);
  open();

  return {
    may: () => may,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    /** The switch. Turning it on asks the phone first: after a no it stays off. */
    async turn(on: boolean) {
      if (on) answered(await remind.ask());
      keep.set({ reminder: { ...keep.get().reminder, on: on && may === 'yes' } });
    },
  };
}
