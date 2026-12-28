// A QR code as far as a card needs one (ISO 18004): the kind for capitals and digits, error correction M, versions 1 to 10. The answer is the
// square of its modules, true where it is ink, without the quiet margin round it.

const ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
// Of each version: correction bytes per block, blocks, bytes of data.
const VERSIONS = [
  [10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 64], [24, 2, 86], [16, 4, 108], [18, 4, 124], [22, 4, 154], [22, 5, 182], [26, 5, 216],
];
// Where the small squares of a version lie, in both directions.
const ALIGN = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

// ------------------------------------------------------------------ the bytes

// Arithmetic of the 256 bytes, for Reed and Solomon.
const times = (a: number, b: number) => {
  let out = 0;
  for (let i = 7; i >= 0; i -= 1) out = (out << 1) ^ ((out >> 7) * 0x11d) ^ (((b >> i) & 1) * a);
  return out;
};

/** The correction bytes of one block. */
export function correction(data: number[], count: number): number[] {
  // The product of (x - 1)(x - 2)(x - 4) and so on, without its leading 1.
  const divisor = new Array<number>(count).fill(0);
  divisor[count - 1] = 1;
  for (let i = 0, root = 1; i < count; i += 1, root = times(root, 2)) {
    for (let k = 0; k < count; k += 1) divisor[k] = times(divisor[k], root) ^ (divisor[k + 1] ?? 0);
  }
  const rest = new Array<number>(count).fill(0);
  for (const byte of data) {
    const factor = byte ^ rest.shift()!;
    rest.push(0);
    divisor.forEach((one, i) => { rest[i] ^= times(one, factor); });
  }
  return rest;
}

// The text as bytes of data, filled up to what the version holds; null when it does not fit.
export function dataBytes(text: string, version: number): number[] | null {
  const room = VERSIONS[version - 1][2] * 8;
  const bits: number[] = [];
  const put = (value: number, count: number) => { for (let i = count - 1; i >= 0; i -= 1) bits.push((value >> i) & 1); };
  put(2, 4);
  put(text.length, version < 10 ? 9 : 11);
  for (let i = 0; i < text.length; i += 2) {
    if (i + 1 < text.length) put(ABC.indexOf(text[i]) * 45 + ABC.indexOf(text[i + 1]), 11);
    else put(ABC.indexOf(text[i]), 6);
  }
  if (bits.length > room) return null;
  put(0, Math.min(4, room - bits.length));
  put(0, (8 - (bits.length % 8)) % 8);
  for (let filler = 0xec; bits.length < room; filler ^= 0xec ^ 0x11) put(filler, 8);
  return Array.from({ length: room / 8 }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((sum, bit) => sum * 2 + bit, 0));
}

// The blocks and their corrections, dealt one byte at a time, so that a stain hurts each of them only a little.
function codewords(data: number[], version: number): number[] {
  const [check, blocks, total] = VERSIONS[version - 1];
  const short = Math.floor(total / blocks);
  let at = 0;
  const parts = Array.from({ length: blocks }, (_, i) => data.slice(at, (at += short + (i >= blocks - (total % blocks) ? 1 : 0))));
  const checks = parts.map((part) => correction(part, check));
  const dealt = (lists: number[][]) => Array.from({ length: Math.max(...lists.map((list) => list.length)) }, (_, i) => lists.flatMap((list) => list.slice(i, i + 1))).flat();
  return [...dealt(parts), ...dealt(checks)];
}

// ------------------------------------------------------------------ the square

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

// The remainder of a check word, as for the form and the version of a code.
const remainder = (value: number, bits: number, by: number) => {
  let rest = value;
  for (let i = 0; i < bits; i += 1) rest = (rest << 1) ^ ((rest >> (bits - 1)) * by);
  return rest;
};

// How hard a square is to read: long rows of one colour, blocks, what looks like a corner mark, and too much or too little ink.
function penalty(square: boolean[][]): number {
  const size = square.length;
  const lines = [...square, ...square[0].map((_, x) => square.map((row) => row[x]))].map((line) => line.map((ink) => (ink ? '1' : '0')).join(''));
  let sum = 0;
  for (const line of lines) {
    for (const [run] of line.matchAll(/0{5,}|1{5,}/g)) sum += run.length - 2;
    sum += 40 * (`0000${line}0000`.match(/(?=00001011101|10111010000)/g)?.length ?? 0);
  }
  let ink = 0;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (square[y][x]) ink += 1;
      if (x && y && square[y][x] === square[y][x - 1] && square[y][x] === square[y - 1][x] && square[y][x] === square[y - 1][x - 1]) sum += 3;
    }
  }
  return sum + 10 * Math.floor(Math.abs((ink * 20) / (size * size) - 10));
}

export function qr(text: string): boolean[][] {
  if ([...text].some((sign) => !ABC.includes(sign))) throw new Error('a sign that this kind of code does not have');
  let version = 1;
  while (version <= VERSIONS.length && !dataBytes(text, version)) version += 1;
  if (version > VERSIONS.length) throw new Error('too long for a code');
  const size = 17 + 4 * version;
  const square = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const fixed = Array.from({ length: size }, () => new Array<boolean>(size).fill(false)); // no data and no mask there
  const set = (x: number, y: number, ink: boolean) => { square[y][x] = ink; fixed[y][x] = true; };

  for (let i = 0; i < size; i += 1) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  // The three corner marks, with the clear ring round each.
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let y = -4; y <= 4; y += 1) {
      for (let x = -4; x <= 4; x += 1) {
        const ring = Math.max(Math.abs(x), Math.abs(y));
        if (cx + x >= 0 && cx + x < size && cy + y >= 0 && cy + y < size) set(cx + x, cy + y, ring !== 2 && ring !== 4);
      }
    }
  }
  const spots = ALIGN[version - 1];
  for (const cx of spots) {
    for (const cy of spots) {
      if ((cx === 6 && cy === 6) || (cx === 6 && cy === size - 7) || (cx === size - 7 && cy === 6)) continue;
      for (let y = -2; y <= 2; y += 1) for (let x = -2; x <= 2; x += 1) set(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
    }
  }
  if (version >= 7) {
    const word = (version << 12) | remainder(version, 12, 0x1f25);
    for (let i = 0; i < 18; i += 1) {
      const [a, b, ink] = [size - 11 + (i % 3), Math.floor(i / 3), ((word >> i) & 1) === 1];
      set(a, b, ink);
      set(b, a, ink);
    }
  }
  // Which correction and which mask: fifteen bits, written twice.
  const form = (mask: number) => {
    const word = ((mask << 10) | remainder(mask, 10, 0x537)) ^ 0x5412; // the two bits for M are 0
    const bit = (i: number) => ((word >> i) & 1) === 1;
    for (let i = 0; i < 15; i += 1) {
      if (i < 6) set(8, i, bit(i));
      else if (i < 8) set(8, i + 1, bit(i));
      else if (i === 8) set(7, 8, bit(i));
      else set(14 - i, 8, bit(i));
      if (i < 8) set(size - 1 - i, 8, bit(i));
      else set(8, size - 15 + i, bit(i));
    }
    set(8, size - 8, true);
  };
  form(0); // keeps their places free

  const words = codewords(dataBytes(text, version)!, version);
  let at = 0;
  // Two columns at a time from the right, up and down in turn, past the column of the timing marks.
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step += 1) {
      for (const x of [right, right - 1]) {
        const y = ((right + 1) & 2) === 0 ? size - 1 - step : step;
        if (fixed[y][x]) continue;
        square[y][x] = at < words.length * 8 && ((words[at >> 3] >> (7 - (at % 8))) & 1) === 1;
        at += 1;
      }
    }
  }

  const masked = (mask: number) => {
    form(mask);
    return square.map((row, y) => row.map((ink, x) => (fixed[y][x] ? ink : ink !== MASKS[mask](x, y))));
  };
  return MASKS.map((_, mask) => masked(mask)).reduce((best, one) => (penalty(one) < penalty(best) ? one : best));
}
