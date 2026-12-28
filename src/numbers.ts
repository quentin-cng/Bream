// The one place that writes numbers and dates in French. No Intl: Hermes, Chrome and Safari do not write them alike.
import { daysBetween, weekdayOf } from './rules/day';

const HARD = '\u00a0'; // the space that does not break
const DAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

const two = (n: number) => String(n).padStart(2, '0');

export function steps(n: number): string {
  return String(Math.floor(n)).replace(/\B(?=(\d{3})+$)/g, HARD);
}

/** A number on a small card: « 8 240 », « 512 k », « 1,2 M ». Never more than was counted. */
export function short(n: number): string {
  if (n < 10_000) return steps(n);
  if (n < 1_000_000) return `${Math.floor(n / 1000)}${HARD}k`;
  const tenths = Math.floor(n / 100_000);
  return `${steps(tenths / 10)}${tenths % 10 ? `,${tenths % 10}` : ''}${HARD}M`;
}

/** A count in full, from a million on in millions with one decimal: « 512 400 », « 2,3 » and « millions ». Never more than was counted. */
export function inFull(n: number): [figures: string, unit: '' | 'million' | 'millions'] {
  if (n < 1_000_000) return [steps(n), ''];
  const tenths = Math.floor(n / 100_000);
  return [`${steps(tenths / 10)}${tenths % 10 ? `,${tenths % 10}` : ''}`, tenths < 20 ? 'million' : 'millions'];
}

export function distance(metres: number): string {
  if (metres < 1000) return `${Math.floor(metres / 10) * 10}${HARD}m`;
  const tenths = Math.floor(metres / 100);
  return `${steps(tenths / 10)},${tenths % 10}${HARD}km`;
}

export function duration(minutes: number): string {
  const whole = Math.floor(minutes);
  return whole < 60 ? `${whole}${HARD}min` : clock(Math.floor(whole / 60), whole % 60);
}

export function clock(hour: number, minute: number): string {
  return `${hour}${HARD}h${HARD}${two(minute)}`;
}

const dateOf = (day: string) => {
  const date = Number(day.slice(8, 10));
  return date === 1 ? '1er' : String(date);
};

/** « aujourd’hui », « hier », « mardi 12 » within the last week, else « 26 déc. », with the year when it is another one. */
export function dayName(day: string, today: string): string {
  const ago = daysBetween(day, today);
  if (ago === 0) return 'aujourd’hui';
  if (ago === 1) return 'hier';
  if (ago > 1 && ago < 7) return `${DAYS[weekdayOf(day)]} ${dateOf(day)}`;
  const name = `${dateOf(day)} ${SHORT[Number(day.slice(5, 7)) - 1]}`;
  return day.slice(0, 4) === today.slice(0, 4) ? name : `${name} ${day.slice(0, 4)}`;
}

export function longDay(day: string): string {
  return `${DAYS[weekdayOf(day)]} ${dateOf(day)} ${monthName(day)}`;
}

/** « 26 décembre 2026 » */
export function fullDay(day: string): string {
  return `${dateOf(day)} ${monthName(day)} ${day.slice(0, 4)}`;
}

export function monthName(day: string): string {
  return MONTHS[Number(day.slice(5, 7)) - 1];
}

export function letterOf(day: string): string {
  return DAYS[weekdayOf(day)][0].toUpperCase();
}

/** In French 0 and 1 take the singular. */
export function plural(n: number, one: string, many: string): string {
  return Math.abs(n) < 2 ? one : many;
}
