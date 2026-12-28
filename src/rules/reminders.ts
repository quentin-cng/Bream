// What the phone is to say and when: one reminder a day at the chosen time, for the seven days from today. Pure: src/phone/ hands the
// list to the phone, anew at every opening of the app, so the reminders stop by themselves after a week without one.
import { addDays, dayOf, daysBetween, midnight } from './day';

export type Reminder = { id: string; at: number; title: string; text: string };

// [title, text], taken in turn by the day: two weeks before one comes again, and the same day always says the same. Written for adults.
// Each holds whatever the day, the hour, the weather and however far the island is. None says a number, reproaches or speaks of the flag or
// the series, so the gentle mode needs no others.
export const LINES: [string, string][] = [
  ['Un tour dehors', 'Quelques minutes suffisent pour changer d’air.'],
  ['La tête', 'Marcher un peu, c’est souvent y voir plus clair.'],
  ['Le corps', 'Longtemps sur une chaise\u00a0? Tes jambes aimeraient bien bouger.'],
  ['Ton dessin', 'Il prend ses couleurs à chaque pas.'],
  ['Une pause', 'Poser l’écran, mettre ses chaussures, prendre l’air.'],
  ['Le cœur', 'Une marche tranquille, c’est déjà prendre soin de lui.'],
  ['Ton île', 'Elle grandit au rythme de tes pas, sans se presser.'],
  ['La tête', 'Un souci qui tourne en rond\u00a0? Emmène-le marcher.'],
  ['En chemin', 'Prends une autre rue, pour voir autre chose.'],
  ['Le corps', 'Dos, hanches, chevilles\u00a0: tout aime bouger un peu.'],
  ['Ton dessin', 'Un bout de chemin, et le voilà qui avance.'],
  ['Juste marcher', 'Sans but ni chrono, ça fait du bien aussi.'],
  ['Un appel à passer\u00a0?', 'Il se passe très bien en marchant.'],
  ['Ton île', 'Une petite marche, un peu plus de couleur.'],
];

const FIRST = 6 * 60; // the earliest time that can be chosen, in minutes of the day
const LAST = 22 * 60; // and the latest

/** The half hour before or after a time of the day, between 6 and 22 o’clock. */
export function halfHour(hour: number, minute: number, way: -1 | 1): { hour: number; minute: number } {
  const at = hour * 60 + minute;
  const next = Math.max(FIRST, Math.min(LAST, (way > 0 ? Math.floor(at / 30) + 1 : Math.ceil(at / 30) - 1) * 30));
  return { hour: Math.floor(next / 60), minute: next % 60 };
}

type Asked = {
  now: number; // milliseconds since 1970
  on: boolean;
  hour: number;
  minute: number;
  reachedToday: boolean; // then today says nothing
  gentle: boolean;
};

export function planReminders({ now, on, hour, minute, reachedToday }: Asked): Reminder[] {
  if (!on) return [];
  const today = dayOf(new Date(now));
  const list: Reminder[] = [];
  for (let i = 0; i < 7; i++) {
    const day = addDays(today, i);
    const at = midnight(day).setHours(hour, minute, 0, 0); // the time on the wall, also over a change of the clocks
    if (at <= now || (i === 0 && reachedToday)) continue;
    const [title, text] = LINES[daysBetween('2000-01-01', day) % LINES.length];
    list.push({ id: `bream-${day}`, at, title, text });
  }
  return list;
}
