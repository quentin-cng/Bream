// How a week is named: a pure function of its arguments.
import { monthName } from '../../numbers';
import { addDays } from '../../rules/day';

const dayOfMonth = (day: string) => (day.slice(8) === '01' ? '1er' : String(Number(day.slice(8))));

/** The two ends of a week: « 14 » and « 20 décembre », with the months and years that are needed to tell them apart. */
export function spanOf(monday: string, today: string): [string, string] {
  const sunday = addDays(monday, 6);
  const year = (day: string) => (day.slice(0, 4) === today.slice(0, 4) && monday.slice(0, 4) === sunday.slice(0, 4) ? '' : `\u00a0${day.slice(0, 4)}`);
  const sameMonth = monday.slice(0, 7) === sunday.slice(0, 7);
  return [
    sameMonth ? dayOfMonth(monday) : `${dayOfMonth(monday)}\u00a0${monthName(monday)}${monday.slice(0, 4) === sunday.slice(0, 4) ? '' : year(monday)}`,
    `${dayOfMonth(sunday)}\u00a0${monthName(sunday)}${year(sunday)}`,
  ];
}
