// « Exporter mes données »: every known day and every kept walk as a table each, and what the app keeps, as three files for the share sheet.
// And the way of one walk as a GPX file.
import type { History } from './health/historyStore';
import type { Day, HealthSource } from './health/source';
import type { Save } from './keep/save';
import type { SharedFile } from './phone/types';
import { dayOf } from './rules/day';
import type { Walk } from './walk/walker';

const HEAD = 'Jour,Pas,Distance (m),Étages,Minutes d’activité,Énergie (kcal)';
const WALKS = 'Jour,Début,Minutes,Pas,Distance (m),Énergie (kcal),Marche rapide (min)';

// join leaves null empty. The mark at the start: without it Excel reads « É » wrong.
const table = (head: string, rows: unknown[][]) => `\ufeff${[head, ...rows.map((row) => row.join(','))].join('\n')}\n`;

/** One line a day from the first that has anything. Empty where nothing is to be seen, which is not 0. */
export function stepsCsv(days: Day[]): string {
  const first = days.findIndex(({ steps, metres, floors, minutes, kcal }) => [steps, metres, floors, minutes, kcal].some((value) => value !== null));
  return table(HEAD, (first < 0 ? [] : days.slice(first)).map(({ date, steps, metres, floors, minutes, kcal }) => [date, steps, metres, floors, minutes, kcal]));
}

const two = (n: number) => String(n).padStart(2, '0');

/** One line a walk, the oldest first. Without steps a way of 0 metres was not measured. */
export function walksCsv(walks: Walk[]): string {
  return table(WALKS, [...walks].sort((a, b) => a.start - b.start).map(({ start, seconds, steps, metres, kcal, brisk }) => {
    const at = new Date(start);
    return [
      dayOf(at), `${two(at.getHours())}:${two(at.getMinutes())}`, Math.floor(seconds / 60), steps,
      metres > 0 || steps !== null ? Math.round(metres) : null, kcal === null ? null : Math.round(kcal), brisk,
    ];
  }));
}

const xml = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * The way of a walk as GPX 1.1: its name, its start and one track. A point knows its second of moving time only: that tells the hour
 * where the walk never rested, and else the points have no time.
 */
export function gpxOf({ start, end, seconds, route }: Walk, name: string): string {
  const unbroken = end - start - seconds * 1000 < 5000;
  const points = route.map(([latitude, longitude, second]) => {
    const time = unbroken ? `<time>${new Date(start + second * 1000).toISOString()}</time>` : '';
    return `<trkpt lat="${latitude.toFixed(6)}" lon="${longitude.toFixed(6)}">${time}</trkpt>`;
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="Bream" xmlns="http://www.topografix.com/GPX/1/1">',
    `<metadata><name>${xml(name)}</name><time>${new Date(start).toISOString()}</time></metadata>`,
    `<trk><name>${xml(name)}</name><trkseg>`,
    ...points,
    '</trkseg></trk>',
    '</gpx>',
    '',
  ].join('\n');
}

export function gpxFile(walk: Walk, name: string): SharedFile {
  const at = new Date(walk.start);
  return { name: `bream-marche-${dayOf(at)}-${two(at.getHours())}${two(at.getMinutes())}.gpx`, type: 'application/gpx+xml', text: gpxOf(walk, name) };
}

// Health is asked for all of it anew: of days older than a year the history keeps the steps only. Not linked, there is what the screens show.
async function everyDay({ status, days, begins }: History, source: HealthSource): Promise<Day[]> {
  if (status !== 'asked') return days;
  try {
    return await source.days(begins && begins < days[0].date ? begins : days[0].date, days[days.length - 1].date);
  } catch (error) {
    console.warn('Bream exports what it has kept of Health', error);
    return days;
  }
}

export async function exportFiles(history: History, source: HealthSource, save: Save, walks: Walk[], at: number): Promise<SharedFile[]> {
  const all = await everyDay(history, source);
  const kept = { exported: new Date(at).toISOString(), ...(history.example && { example: true }), save }; // save.island: the island's state
  return [
    { name: 'bream-pas.csv', type: 'text/csv', text: stepsCsv(all) },
    { name: 'bream.json', type: 'application/json', text: JSON.stringify(kept, null, 2) },
    { name: 'bream-marches.csv', type: 'text/csv', text: walksCsv(walks) },
  ];
}
