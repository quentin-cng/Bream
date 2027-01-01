// What the stamp of a postcard says (docs/design/2026-12-26-app/PLAN.md, section 13): BREAM:C1, then in base45 a few bytes with the day,
// the steps if they are told, one of four greetings, the name, and every piece by its number, its place and how far it is painted. All of it
// is in the small alphabet of QR codes. The card of another island than the first is a BREAM:C2, which begins with the number of that island and is the
// same after it; a Bream from before the archipelago says of it that it is a newer one. An island that is broader than those could be is a BREAM:C3: the number of
// the island, whichever it is, and places that take one bit more. A BREAM:C4 is a C3 whose pieces take two bits more, for the drawings after the 64th. A card comes from anybody: whatever is not exactly such a text is no card.
import { addDays, daysBetween, mondayOf } from './day';

type CardPiece = { id: string; x: number; y: number; paint: number };
export type Postcard = { isle?: string; day: string; steps: number | null; hello: number; name: string; pieces: CardPiece[] };

// The number of a piece is its line here, and its price is what « painted » is measured by. The list only ever grows: a new piece gets a new
// line at the end, and none is ever moved or taken out, or old cards would show something else (a test holds it against pieces.js).
export const PIECES: [id: string, steps: number][] = [
  ['house', 3000], ['maison-2', 4500], ['maison-3', 7000], ['prairie', 1000], ['grove', 1500], ['puits', 1500], ['garden', 2000],
  ['pond', 2000], ['etal', 2500], ['verger', 2500], ['fontaine', 3000], ['serre', 3500], ['chaumiere', 4000], ['kiosque', 4000],
  ['botte', 4500], ['boulangerie', 5000], ['cabane', 5500], ['moulin', 6000], ['montgolfiere', 6500], ['phare', 7500], ['observatoire', 8000],
  // >>> islands: tools/studio/catalogue.mjs writes these lines
  ['boulangerie-2', 6500],
  ['boulangerie-3', 9000],
  ['serre-2', 5000],
  ['serre-3', 7500],
  ['phare-2', 9000],
  ['phare-3', 11000],
  ['botte-2', 6000],
  ['botte-3', 8500],
  ['observatoire-2', 9500],
  ['observatoire-3', 12000],
  ['the', 4500],
  ['the-2', 6000],
  ['the-3', 8500],
  ['pont', 3500],
  ['lanternes', 3000],
  ['bain', 5000],
  ['sable', 2000],
  ['carpes', 2500],
  ['limonade', 4500],
  ['limonade-2', 6000],
  ['limonade-3', 8500],
  ['gare', 5500],
  ['couleurs', 3000],
  ['forge', 4000],
  ['roulotte', 3500],
  ['cactus', 2000],
  ['chocolat', 4500],
  ['chocolat-2', 6000],
  ['chocolat-3', 8500],
  ['patinoire', 4000],
  ['tricot', 3500],
  ['igloo', 5000],
  ['poste', 3000],
  ['sapin', 2500],
  ['navire', 4500],
  ['navire-2', 6000],
  ['navire-3', 8500],
  ['coiffeur', 4000],
  ['filets', 3000],
  ['glacier', 2500],
  ['manege', 5500],
  ['ancre', 2000],
  ['verrerie', 4500],
  ['verrerie-2', 6000],
  ['verrerie-3', 8500],
  ['fournee', 4000],
  ['geyser', 3000],
  ['cloche', 3500],
  ['cristaux', 2500],
  ['artifice', 5000],
  ['etoiles', 4500],
  ['etoiles-2', 6000],
  ['etoiles-3', 8500],
  ['planetaire', 5500],
  ['lueurs', 3000],
  ['reves', 5000],
  ['lit', 2500],
  ['theatre', 4000],
  // <<< islands
];

// The islands by their number: as with the pieces, new ones go to the end (a test holds it against isles.js).
export const ISLES = ['home', 'japon', 'ouest', 'hiver', 'maree', 'braise', 'minuit'];

const HELLOS = 4;
export const LETTERS = 24; // of a name
const BYTES = 48; // and that many bytes: a name of signs that take four each is cut sooner, and the code stays small
const INNER = 19; // the first places: the only ones the island had until it became broader
const OLDER = 31; // with those two steps from the middle: all that a C1 and a C2 can tell, and as many pieces
const PLACES = 41; // all of them, as many as the game has (a test holds it against game.js)
const OWN = 40; // texts of one's own cards that are remembered
const FIRST = '2026-01-01'; // days are counted from here, in two bytes
const HEAD = 'BREAM:C';
const ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

/** Where the card shows its code: the middle of the square and its side with the quiet margin, on a card of 1080 × 1620. The page finds the
 * rest of a card from there (modules/bream-island/game/read.js has the same numbers; a test compares them). */
export const STAMP = { cx: 870, cy: 204, box: 270 };

// ------------------------------------------------------------------ places

// The island grows along its middle: a place with x = y, then the two beside it, and so on. The ones further out came later and have the
// numbers after those, so that older cards show what they always did.
export function placeOf(index: number): { x: number; y: number } {
  if (index >= INNER) {
    const [far, from] = index >= OLDER ? [3, OLDER] : [2, INNER];
    const [near, left] = [Math.floor((index - from) / 2), (index - from) % 2 === 1];
    return left ? { x: near, y: near + far } : { x: near + far, y: near };
  }
  const [row, side] = [Math.floor(index / 3), index % 3];
  return { x: row + (side === 1 ? 1 : 0), y: row + (side === 2 ? 1 : 0) };
}

function placeAt(x: number, y: number): number | null {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || Math.abs(x - y) > 3) return null;
  const [near, far] = [Math.min(x, y), Math.abs(x - y)];
  if (far < 2) { const index = near * 3 + (x > y ? 1 : y > x ? 2 : 0); return index < INNER ? index : null; }
  const index = (far === 2 ? INNER : OLDER) + near * 2 + (y > x ? 1 : 0);
  return index < (far === 2 ? OLDER : PLACES) ? index : null;
}

// ------------------------------------------------------------------ the name

const utf8 = (text: string) => encodeURIComponent(text).replace(/%([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
const fromUtf8 = (bytes: number[]) => decodeURIComponent(bytes.map((byte) => `%${byte.toString(16).padStart(2, '0')}`).join(''));

/** A name as a card can carry it: no signs that are not seen or turn the writing round, one space between words, not too long. */
export function cardName(name: string): string {
  // Half a pair of signs has no bytes of its own: it is left out.
  const signs = Array.from(name.normalize('NFC')).filter((sign) => !(sign.length === 1 && sign >= '\ud800' && sign <= '\udfff'));
  const clean = signs.join('').replace(/\s+/g, ' ').replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200c\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '').trim();
  const letters = Array.from(clean).slice(0, LETTERS);
  while (utf8(letters.join('')).length > BYTES) letters.pop();
  return letters.join('').replace(/\u200d+$/, '').trim();
}

// ------------------------------------------------------------------ bits

function writer() {
  const bytes: number[] = [];
  let at = 0;
  return {
    bytes,
    put(value: number, bits: number) {
      for (let i = bits - 1; i >= 0; i -= 1, at += 1) {
        if (at % 8 === 0) bytes.push(0);
        bytes[at >> 3] |= (Math.floor(value / 2 ** i) % 2) << (7 - (at % 8));
      }
    },
  };
}

function reader(bytes: number[]) {
  let at = 0;
  return {
    take(bits: number) {
      if (at + bits > bytes.length * 8) throw new Error('the card ends too soon');
      let value = 0;
      for (let i = 0; i < bits; i += 1, at += 1) value = value * 2 + ((bytes[at >> 3] >> (7 - (at % 8))) & 1);
      return value;
    },
    /** Nothing but the zeros that fill the last byte is left. */
    done() {
      return bytes.length * 8 - at < 8 && this.take(bytes.length * 8 - at) === 0;
    },
  };
}

function base45(bytes: number[]): string {
  let text = '';
  for (let i = 0; i < bytes.length; i += 2) {
    const pair = i + 1 < bytes.length;
    let value = pair ? bytes[i] * 256 + bytes[i + 1] : bytes[i];
    for (let k = 0; k < (pair ? 3 : 2); k += 1, value = Math.floor(value / 45)) text += ABC[value % 45];
  }
  return text;
}

function bytesOf(text: string): number[] | null {
  const bytes: number[] = [];
  if (text.length % 3 === 1) return null;
  for (let i = 0; i < text.length; i += 3) {
    const group = Array.from(text.slice(i, i + 3), (sign) => ABC.indexOf(sign));
    if (group.includes(-1)) return null;
    const value = group.reduceRight((sum, digit) => sum * 45 + digit, 0);
    if (group.length === 3) {
      if (value > 0xffff) return null;
      bytes.push(value >> 8, value & 0xff);
    } else {
      if (value > 0xff) return null;
      bytes.push(value);
    }
  }
  return bytes;
}

// ------------------------------------------------------------------ the card

/** The text of the code. A piece that this list does not know, or that stands where no card can say, is left out. */
export function pack(card: Postcard): string {
  const taken = new Set<number>();
  const pieces = card.pieces.flatMap(({ id, x, y, paint }) => {
    const number = PIECES.findIndex(([known]) => known === id);
    const place = placeAt(x, y);
    if (number < 0 || place === null || taken.has(place)) return [];
    taken.add(place);
    return [{ number, place, share: Math.max(0, paint) / PIECES[number][1], painted: paint > PIECES[number][1] - 0.5 }];
  });
  const isle = Math.max(0, ISLES.indexOf(card.isle ?? 'home'));
  const version = pieces.some(({ number }) => number >= 64) ? 4 : pieces.some(({ place }) => place >= OLDER) ? 3 : isle ? 2 : 1; // the oldest that can tell it: most friends can read that
  const wide = version > 2 ? 6 : 5; // bits of a place, and of how many there are
  const kinds = version > 3 ? 8 : 6; // bits of the number of a piece

  const { put, bytes } = writer();
  if (version > 1) put(isle, 4);
  put(Math.min(0xffff, Math.max(0, daysBetween(FIRST, card.day))), 16);
  put(card.steps === null ? 0 : 1, 1);
  put(card.hello >= 0 && card.hello < HELLOS ? Math.floor(card.hello) : 0, 2);
  if (card.steps !== null) put(Math.min(0xffffff, Math.max(0, Math.floor(card.steps))), 24);

  const name = utf8(cardName(card.name));
  put(name.length, 6);
  for (let i = 0; i < name.length; i += 1) put(name.charCodeAt(i), 8);

  put(pieces.length, wide);
  for (const { number, place, share, painted } of pieces) {
    put(number, kinds);
    put(place, wide);
    put(painted ? 1 : 0, 1);
    if (!painted) put(Math.min(63, Math.floor(share * 64) || 0), 6);
  }
  return `${HEAD}${version}${base45(bytes)}`;
}

/** The card a code carries. 'newer': one that a later Bream wrote. null: no card, or a broken one. */
export function unpack(text: unknown): Postcard | 'newer' | null {
  if (typeof text !== 'string' || text.length > 400 || !text.startsWith(HEAD)) return null;
  const version = text[HEAD.length];
  if (version >= '5' && version <= '9') return 'newer';
  const bytes = version >= '1' && version <= '4' ? bytesOf(text.slice(HEAD.length + 1)) : null;
  if (!bytes) return null;
  try {
    const bits = reader(bytes);
    const number = version === '1' ? 0 : bits.take(4);
    const wide = version >= '3' ? 6 : 5;
    const kinds = version === '4' ? 8 : 6;
    if (number >= ISLES.length) return 'newer';
    if (version === '2' && !number) return null; // the first island has the older kind of card
    const day = addDays(FIRST, bits.take(16));
    const told = bits.take(1) === 1;
    const hello = bits.take(2);
    const steps = told ? bits.take(24) : null;

    const long = bits.take(6);
    const name = fromUtf8(Array.from({ length: long }, () => bits.take(8))); // throws on bytes that are no writing
    if (long > BYTES || name !== cardName(name)) return null;

    const taken = new Set<number>();
    const pieces: CardPiece[] = [];
    for (let left = bits.take(wide); left > 0; left -= 1) {
      const known = PIECES[bits.take(kinds)]; // a piece of a later Bream is left out
      const place = bits.take(wide);
      const share = bits.take(1) === 1 ? 1 : bits.take(6) / 64;
      if (taken.has(place)) return null;
      taken.add(place);
      if (known && place < (version >= '3' ? PLACES : OLDER)) pieces.push({ id: known[0], ...placeOf(place), paint: Math.floor(share * known[1]) });
    }
    return bits.done() ? { ...(number && { isle: ISLES[number] }), day, steps, hello, name, pieces } : null;
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------ the cards received

type Kept = { id: string; day: string; text: string }; // as the app's save lists them (src/keep/save.ts), newest first

/** The list with a card that was opened. One that is there already stays as it is, with the day it first came: it is never counted twice. */
export function withCard(cards: Kept[], text: string, day: string, id: string): { cards: Kept[]; id: string } {
  const had = cards.find((card) => card.text === text);
  return had ? { cards, id: had.id } : { cards: [{ id, day, text }, ...cards], id };
}

// ------------------------------------------------------------------ what one's own card tells

/** The steps a card tells: this week's since Monday, or today's while the week has no others. null: there are none to tell. */
export function toldSteps(days: { date: string; steps: number | null }[], today: string): { steps: number; of: 'today' | 'week' } | null {
  const monday = mondayOf(today);
  const walked = (from: string) => days.reduce((sum, day) => sum + (day.date >= from && day.date <= today ? day.steps ?? 0 : 0), 0);
  const [week, todays] = [walked(monday), walked(today)];
  if (!week) return null;
  return week > todays ? { steps: week, of: 'week' } : { steps: todays, of: 'today' };
}

/** Whether one's card tells the steps. In gentle mode it does not until one has asked for it there. */
export const tellsSteps = (postcard: { steps: boolean; gentle?: unknown }, gentle: boolean) => (gentle ? postcard.gentle === true : postcard.steps);

/** How many drawings have their colours. A house that is being made larger was painted before. */
export function paintedOn(pieces: { id: string; paint: number }[]): number {
  return pieces.filter(({ id, paint }) => /-[23]$/.test(id) || paint > (PIECES.find(([known]) => known === id)?.[1] ?? Infinity) - 0.5).length;
}

/** The texts of one's own cards with one more, so that one of them is known again when it comes back as a picture. */
export function withOwn(own: unknown, text: string): string[] {
  const list: unknown[] = Array.isArray(own) ? own : [];
  if (list[0] === text) return list as string[]; // the same list: nothing new to keep
  return [text, ...list.filter((one): one is string => typeof one === 'string' && one !== text)].slice(0, OWN);
}
export const isOwn = (own: unknown, text: string) => Array.isArray(own) && own.includes(text);
