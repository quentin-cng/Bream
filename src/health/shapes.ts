import { dayOf, midnight } from '../rules/day';
import type { Day } from './source';

export const emptyDay = (date: string): Day => ({ date, steps: null, metres: null, floors: null, minutes: null, kcal: null });

export const emptyHours = (): (number | null)[] => Array<number | null>(24).fill(null);

export const isDay = (text: unknown): text is string =>
  typeof text === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(text) && dayOf(midnight(text)) === text;
