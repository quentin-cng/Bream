// Every step the app knows of. Health hears of steps some minutes late, and may not be allowed to show them; a walk of the app has counted its
// own. So where Health is behind the walk, the walk's count holds until it has caught up, and where Health shows nothing at all, the walks
// are what there is. Never both: a step is counted once.
import type { Day, HealthSource } from '../health/source';
import { dayOf } from '../rules/day';
import type { Kept } from './kept';
import type { Going } from './walker';

/** The steps of a day that a walk has counted and Health does not show yet. */
export function ahead({ day, health, now, going, kept }: { day: string; health: number | null; now: number; going: Pick<Going, 'phase' | 'steps'>; kept: Pick<Kept, 'aim' | 'late'> }): number {
  const { aim, late } = kept;
  const walk = going.phase !== 'none' && aim && going.steps !== null ? { day: aim.day, base: aim.base, walked: going.steps }
    : late && now <= late.until ? late : null;
  return walk && walk.day === day ? Math.max(0, walk.base + walk.walked - Math.floor(health ?? 0)) : 0;
}

type Walked = { start: number; steps: number | null; metres: number; kcal: number | null };

export function withWalks(health: HealthSource, walker: { get(): Going; watch(changed: () => void): () => void }, walks: { get(): Kept }): HealthSource {
  // The walks of the app from a moment on, the one that goes too; at its end that one is kept a moment before it is over.
  const own = (from: number): Walked[] => {
    const going = walker.get();
    const kept = walks.get().walks;
    const goes = going.phase !== 'none' && !kept.some(({ start }) => Math.abs(start - going.start) < 1000);
    return [...kept, ...(goes ? [going] : [])].filter(({ start }) => start >= from);
  };
  const gone = (from: string, to = from) => Object.entries(walks.get().gone).reduce((all, [day, steps]) => (day >= from && day <= to ? all + steps : all), 0);
  const sum = (list: Walked[], of: 'steps' | 'metres' | 'kcal') => Math.floor(list.reduce((all, walk) => all + (walk[of] ?? 0), 0)) || null;

  // What Health does not show of a day yet: the steps that a walk has counted beyond it, and the same share of that walk's way and energy.
  function missing(day: Day): { steps: number; metres: number; kcal: number } | null {
    const [going, kept] = [walker.get(), walks.get()];
    const steps = day.steps === null ? 0 : ahead({ day: day.date, health: day.steps, now: Date.now(), going, kept });
    if (!steps) return null;
    const walk: Walked | undefined = going.phase !== 'none' ? going : kept.walks.find((one) => one.steps === kept.late?.walked);
    const share = walk?.steps ? Math.min(1, steps / walk.steps) : 0;
    return { steps, metres: (walk?.metres ?? 0) * share, kcal: (walk?.kcal ?? 0) * share };
  }

  async function days(from: string, to: string): Promise<Day[]> {
    const found = await health.days(from, to);
    return found.map((day) => {
      if (day.steps === null) {
        const mine = own(0).filter(({ start }) => dayOf(new Date(start)) === day.date);
        return { ...day, steps: (sum(mine, 'steps') ?? 0) + gone(day.date) || null, metres: day.metres ?? sum(mine, 'metres'), kcal: day.kcal ?? sum(mine, 'kcal') };
      }
      const more = missing(day);
      // A kind that Health does not show stays unknown: the walk alone is not the day.
      return more ? { ...day, steps: day.steps + more.steps, metres: day.metres && day.metres + more.metres, kcal: day.kcal && day.kcal + more.kcal } : day;
    });
  }

  return {
    ...health,
    days,
    async hours(day) {
      const [found, [whole]] = await Promise.all([health.hours(day), health.days(day, day)]);
      const hours = [...found];
      const put = (at: number, steps: number) => { const hour = new Date(at).getHours(); hours[hour] = (hours[hour] ?? 0) + steps; };
      if (whole.steps === null) own(0).filter(({ start, steps }) => steps && dayOf(new Date(start)) === day).forEach(({ start, steps }) => put(start, steps!));
      else if (day === dayOf(new Date())) put(Date.now(), missing(whole)?.steps ?? 0); // a day that is over has no present hour
      return hours;
    },
    async since(moment) {
      const now = Date.now();
      const today = dayOf(new Date(now));
      const [total, [day]] = await Promise.all([health.since(moment), health.days(today, today)]);
      if (total === null) return (sum(own(moment), 'steps') ?? 0) + gone(dayOf(new Date(moment)), today) || null;
      return total + ahead({ day: today, health: day.steps, now, going: walker.get(), kept: walks.get() });
    },
    watch(changed) {
      let phase = walker.get().phase;
      const stops = [health.watch(changed), walker.watch(() => {
        const next = walker.get().phase;
        if (next !== phase) { phase = next; changed(); }
      })];
      return () => stops.forEach((stop) => stop());
    },
  };
}
