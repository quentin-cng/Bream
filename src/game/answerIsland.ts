import type { Day, HealthSource, HealthStatus } from '../health/source';
import { dayOf } from '../rules/day';

/** What the page asks for: whether Health can be asked, that it be asked, or the steps since a moment (milliseconds since 1970). */
type IslandQuestion = { type: 'health' } | { type: 'connect' } | { type: 'steps'; since: number };

type IslandAnswer =
  // new: Health was never asked. asked: it was, and Apple does not say what the answer was. none: there is no Health here.
  | { type: 'health'; status: HealthStatus }
  // since: the moment that was asked for. total: since then. today: since midnight. null: no steps can be seen, for want of steps or of
  // permission.
  | { type: 'steps'; since: number; total: number | null; today: number | null }
  // The phone was locked, or Health failed: ask again later.
  | { type: 'steps'; since: number; failed: true };

const today = async (source: HealthSource, day = dayOf(new Date())) => (await source.days(day, day))[0];

/** learn: hears of the day that was read for the island, so that no screen shows an older number beside it. */
export async function answerIsland(question: IslandQuestion, source: HealthSource, learn?: (day: Day) => void): Promise<IslandAnswer | null> {
  switch (question.type) {
    case 'health':
      return { type: 'health', status: await source.status() };
    case 'connect':
      return { type: 'health', status: await source.connect() };
    case 'steps': {
      const { since } = question;
      try {
        const [total, day] = await Promise.all([source.since(since), today(source)]);
        learn?.(day);
        return { type: 'steps', since, total, today: day.steps };
      } catch {
        return { type: 'steps', since, failed: true };
      }
    }
    default:
      return null; // a page newer than this app
  }
}
