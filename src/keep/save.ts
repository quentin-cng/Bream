// What the app keeps of itself (docs/design/2026-12-26-app/PLAN.md, section 5): read, repaired and written as one JSON text. No React and
// no phone here. An old file loads for ever: a new field needs a default below and nothing else, and unknown fields are passed through.
import type { Isle, IslandState } from '../game/messages';
import type { Weight } from '../health/source';
import { planOf, type Plan } from '../rules/plan';

export type Goal = { from: string; steps: number };
/** Where what the camera shows of the island lies in a picture of it, counted from the picture's corner in the island's own measure. unit: the
 *  picture's pixels in one of that. */
export type Lies = { x: number; y: number; w: number; h: number; unit: number };
/** A picture of the island, which lies beside this file. at: when it was taken, milliseconds since 1970, and its name. */
export type Shot = { at: number; w: number; h: number; evening: boolean; lies: Lies | null };

export type Save = {
  v: number;
  first: string; // the day of the first start, YYYY-MM-DD
  name: string;
  goals: Goal[]; // newest last
  rest: number; // rest days a week
  gentle: boolean;
  sounds: { on: boolean; air: boolean; steps: boolean }; // the small ones, the air around the island, its boots on a walk
  reminder: { on: boolean; hour: number; minute: number };
  island: IslandState | null; // the last known state of the island
  shots: Shot[]; // of the island: one by day and one in the evening at most, the newest first
  seen: Record<string, string>; // what was shown once: the day
  stamps: Record<string, string>; // the day
  met?: Record<string, string>; // the neighbours of the island: the day each was first seen
  opened: string | null; // the last day on which the app was open
  finds: { id: string; day: string }[]; // what the small challenges brought, oldest first
  postcard: { steps: boolean; gentle?: boolean; mine?: string[] }; // what one's own card says, and in gentle mode; the texts of those made
  cards: Card[]; // received, newest first; their pictures lie beside this file
  hello: string | null; // the day the first start was gone through
  why: string[]; // what one came for, as chosen there: weight, more, heart, head, shape
  body: { born: number | null; cm: number | null }; // the year of birth and the height: for the weight only
  weight: { on: boolean; aim: number | null; hidden: boolean }; // is it followed; a small aim in kilograms; its numbers are hidden
  weighings: Weight[]; // the oldest first; only where the phone's own Health keeps none
  plan: Plan | null;
};
export type Card = { id: string; day: string; text: string }; // the day it came, what its stamp says

type Loose = Record<string, unknown>;

const object = (value: unknown): value is Loose => typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown, else_ = '') => (typeof value === 'string' ? value : else_);
const truth = (value: unknown, else_ = false) => (typeof value === 'boolean' ? value : else_);
const number = (value: unknown, else_ = 0) => (typeof value === 'number' && Number.isFinite(value) ? value : else_);
const whole = (value: unknown, least: number, most: number, else_: number) =>
  Number.isInteger(value) && (value as number) >= least && (value as number) <= most ? (value as number) : else_;
const list = <T>(value: unknown, each: (entry: unknown) => T | null): T[] =>
  Array.isArray(value) ? value.map(each).filter((entry): entry is T => entry !== null) : [];
const day = (value: unknown) => (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null);
const days = (value: unknown) =>
  Object.fromEntries(Object.entries(object(value) ? value : {}).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));

const find = (value: unknown) => (object(value) && typeof value.id === 'string' && day(value.day) ? (value as { id: string; day: string }) : null);
const card = (value: unknown) => (find(value) && typeof (value as Loose).text === 'string' ? (value as Card) : null);
const goal = (value: unknown): Goal | null =>
  object(value) && day(value.from) && number(value.steps) > 0 ? (value as Goal) : null;

const weighing = (value: unknown) => (object(value) && number(value.at) > 0 && number(value.kg) > 0 ? (value as Weight) : null);

export function liesOf(value: unknown): Lies | null {
  if (!object(value) || !(number(value.w) > 0) || !(number(value.h) > 0) || !(number(value.unit) > 0)) return null;
  return { x: number(value.x), y: number(value.y), w: value.w as number, h: value.h as number, unit: value.unit as number };
}
const shot = (value: unknown): Shot | null =>
  object(value) && number(value.at) > 0 && number(value.w) > 0 && number(value.h) > 0
    ? { at: value.at as number, w: value.w as number, h: value.h as number, evening: truth(value.evening), lies: liesOf(value.lies) }
    : null;

const isle = (value: Loose): Isle => ({
  pieces: list(value.pieces, (piece) =>
    object(piece) && typeof piece.id === 'string' && Number.isFinite(piece.x) && Number.isFinite(piece.y)
      ? { ...piece, id: piece.id, x: piece.x as number, y: piece.y as number, paint: number(piece.paint), order: number(piece.order) }
      : null),
  ...(Array.isArray(value.shelf) && {
    shelf: list(value.shelf, (piece) => (object(piece) && typeof piece.id === 'string' ? { id: piece.id, paint: number(piece.paint), order: number(piece.order) } : null)),
  }),
});

/** What the page told of the island, with every field there; null when it is nothing of the kind. */
export function islandState(value: unknown): IslandState | null {
  if (!object(value)) return null;
  const book = value.book;
  return {
    ...value,
    ...isle(value),
    // Not there in what an older page told: then there is the first island alone.
    ...('isle' in value && { isle: text(value.isle) || 'home' }),
    ...('isles' in value && { isles: Object.fromEntries(Object.entries(object(value.isles) ? value.isles : {}).flatMap(([id, one]) => (object(one) ? [[id, isle(one)]] : []))) }),
    ...('everywhere' in value && { everywhere: truth(value.everywhere) }),
    bank: number(value.bank),
    walked: number(value.walked),
    seen: truth(value.seen),
    linked: truth(value.linked),
    finger: truth(value.finger),
    evening: truth(value.evening),
    big: truth(value.big),
    book: object(book) && Number.isFinite(book.since) && Number.isFinite(book.counted) ? (book as { since: number; counted: number }) : null,
    who: list(value.who, (who) => (typeof who === 'string' ? who : null)),
    places: number(value.places),
  };
}

/** A file of any age and in any state: every field that is missing or of a wrong kind gets its default, and only that one. */
function repair(raw: Loose, today: string): Save {
  const reminder = object(raw.reminder) ? raw.reminder : {};
  const postcard = object(raw.postcard) ? raw.postcard : {};
  const body = object(raw.body) ? raw.body : {};
  const weight = object(raw.weight) ? raw.weight : {};
  const sounds = object(raw.sounds) ? raw.sounds : {};
  const first = day(raw.first) ?? today;
  const goals = list(raw.goals, goal);
  return {
    ...raw,
    v: Math.max(1, number(raw.v, 1)), // a file from a newer app keeps its number
    first,
    name: text(raw.name),
    goals,
    rest: whole(raw.rest, 0, 5, 2),
    gentle: truth(raw.gentle),
    sounds: { ...sounds, on: truth(sounds.on, true), air: truth(sounds.air, true), steps: truth(sounds.steps) },
    reminder: { ...reminder, on: truth(reminder.on), hour: whole(reminder.hour, 0, 23, 18), minute: whole(reminder.minute, 0, 59, 0) },
    island: islandState(raw.island),
    shots: list(raw.shots, shot),
    seen: days(raw.seen),
    stamps: days(raw.stamps),
    ...(raw.met === undefined ? null : { met: days(raw.met) }),
    opened: day(raw.opened),
    finds: list(raw.finds, find),
    postcard: { ...postcard, steps: truth(postcard.steps, true) },
    cards: list(raw.cards, card),
    hello: day(raw.hello) ?? (goals.length ? first : null), // whoever has a goal already has long begun
    why: list(raw.why, (why) => (typeof why === 'string' ? why : null)),
    body: { ...body, born: whole(body.born, 1900, 2100, 0) || null, cm: whole(body.cm, 80, 250, 0) || null },
    weight: { ...weight, on: truth(weight.on), aim: number(weight.aim) > 0 ? (weight.aim as number) : null, hidden: truth(weight.hidden) },
    weighings: list(raw.weighings, weighing).sort((a, b) => a.at - b.at),
    plan: planOf(raw.plan),
  };
}

export const fresh = (today: string): Save => repair({}, today);

/** The text of a file; null when there is none or it is broken as a whole. */
export function read(file: string | null, today: string): Save | null {
  if (file === null) return null;
  try {
    const raw: unknown = JSON.parse(file);
    return object(raw) ? repair(raw, today) : null;
  } catch {
    return null;
  }
}

export const write = (save: Save): string => JSON.stringify(save);
