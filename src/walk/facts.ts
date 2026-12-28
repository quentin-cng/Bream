// What is told of a walk: its time, its pace, the hour of the day it began.

type Hour = 'morning' | 'noon' | 'afternoon' | 'evening';

/** The name and the colour of a walk go by the hour it began, local time. The evening lasts until the morning. */
export function hourOf(moment: number): Hour {
  const hour = new Date(moment).getHours();
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 14) return 'noon';
  return hour >= 14 && hour < 18 ? 'afternoon' : 'evening';
}

const two = (n: number) => String(n).padStart(2, '0');

/** The time of a walk as a watch writes it: 0:07, 12:34, 1:02:03. */
export function timer(seconds: number): string {
  const all = Math.max(0, Math.floor(seconds));
  const [hours, minutes] = [Math.floor(all / 3600), Math.floor(all / 60) % 60];
  return `${hours ? `${hours}:${two(minutes)}` : minutes}:${two(all % 60)}`;
}

// « 11’54 »: minutes and seconds for a kilometre. Slower than an hour for one is no walk.
function perKilometre(seconds: number, metres: number): string | null {
  const each = Math.round((seconds * 1000) / metres);
  return each > 0 && each <= 3600 ? `${Math.floor(each / 60)}’${two(each % 60)}` : null;
}

/** The average of a walk; null while too little was walked for it to mean anything. */
export const pace = (seconds: number, metres: number) => (metres < 50 ? null : perKilometre(seconds, metres));

const KILOS = 70; // the weight counted with while Health shows none

/**
 * Energy walked off above resting, in whole kcal: the level-ground equation of docs/design/2026-12-26-app/study/weight.md (LCDA), from the
 * average speed S in m/s: (1.94 S^0.43 + 0.24 S^4) watts a kilogram. It holds for walking; faster than 2 m/s each metre counts as at
 * 2 m/s. An estimate, shown and never written into Health.
 */
export function kcalOf(metres: number, seconds: number, kilos = KILOS): number {
  if (!(metres > 0 && seconds > 0)) return 0;
  const speed = Math.min(2, metres / seconds);
  return Math.floor(((1.94 * speed ** 0.43 + 0.24 * speed ** 4) * kilos * (metres / speed)) / 4184);
}
