// The phone through modules/bream-phone, which is handed in; null where there is none (the tests): then it can nothing.
import type { Reminder } from '../rules/reminders';
import type { May, Phone, SharedFile } from './types';

export interface BreamPhone {
  feel(kind: string): void;
  privateFolder?(): string | null; // a build without it has no such function
  share(files: SharedFile[]): Promise<boolean>;
  pick(): Promise<string | null>;
  mayRemind(): Promise<May>;
  askToRemind(): Promise<'yes' | 'no'>;
  plan(list: Reminder[]): Promise<void>;
  addListener(event: 'onRemind', listener: () => void): { remove(): void };
}

export function nativePhone(native: BreamPhone | null): Phone {
  const there = native !== null;
  return {
    can: { feel: there, share: there, pick: there, remind: there },
    feel: (kind) => native?.feel(kind),
    privateFolder: () => native?.privateFolder?.() ?? null,
    share: async (files) => (native ? native.share(files) : false),
    pick: async () => (native ? native.pick() : null),
    remind: {
      may: async () => (native ? native.mayRemind() : 'no'),
      ask: async () => (native ? native.askToRemind() : 'no'),
      plan: async (list) => native?.plan(list),
      touched(then) {
        const listener = native?.addListener('onRemind', then);
        return () => listener?.remove();
      },
    },
  };
}
