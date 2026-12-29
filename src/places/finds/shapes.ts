// Simple drawings of the finds, until each has a painting of its own: PICTURES in FindPicture.tsx takes over one by one. A drawing is a list of
// paths in a square of 100, from back to front: [d, colour of its inside, or null for a line alone].
export type Shape = [d: string, fill: string | null];

const round = (x: number, y: number, r: number, s = r) => `M${x - r} ${y}a${r} ${s} 0 1 0 ${2 * r} 0a${r} ${s} 0 1 0 ${-2 * r} 0Z`;
const at = (x: number, y: number, far: number, turn: number) => {
  const a = (turn * Math.PI) / 180;
  return [x + far * Math.sin(a), y - far * Math.cos(a)].map((v) => Math.round(v * 10) / 10);
};
/** A pointed or a blunt drop from (x, y) outwards. */
const petal = (x: number, y: number, long: number, wide: number, turn: number, blunt = 0.9) => {
  const [ax, ay] = at(x, y, long, turn);
  const [bx, by] = at(...(at(x, y, long * 0.3, turn) as [number, number]), wide, turn - 90);
  const [cx, cy] = at(...(at(x, y, long * blunt, turn) as [number, number]), wide, turn - 90);
  const [dx, dy] = at(...(at(x, y, long * blunt, turn) as [number, number]), wide, turn + 90);
  const [ex, ey] = at(...(at(x, y, long * 0.3, turn) as [number, number]), wide, turn + 90);
  return `M${x} ${y}C${bx} ${by} ${cx} ${cy} ${ax} ${ay}C${dx} ${dy} ${ex} ${ey} ${x} ${y}Z`;
};
const around = (n: number, each: (turn: number) => Shape, from = 0): Shape[] => Array.from({ length: n }, (_, i) => each(from + (360 / n) * i));

const GREEN = '#7DAA58';
const WOOD = '#A8713F';

const stem: Shape = ['M50 56C52 70 49 80 46 92', null];
const flower = (n: number, colour: string, heart: string, { long = 27, wide = 13, low = 40, blunt = 1.1 } = {}): Shape[] => [
  ['M50 56C52 70 49 80 46 92', null], [petal(49, 80, 22, 8, 62, 0.6), GREEN],
  ...around(n, (turn) => [petal(50, low, long, wide, turn, blunt), colour]), [round(50, low, 8), heart],
];
const leaf = (colour: string, wide = 34): Shape[] => [
  [petal(50, 84, 72, wide, 8, 0.6), colour], ['M46 95L50 84C52 62 55 40 59 22', null], ['M51 66L66 54M52 54L40 44M54 42L64 33', null],
];
const feather = (colour: string, tip: string): Shape[] => [
  ['M30 84C24 56 38 24 72 12C80 40 66 72 34 80Z', colour], ['M52 24C58 18 65 14 72 12C76 25 74 38 68 50Z', tip],
  ['M24 94C34 66 50 38 72 12', null], ['M37 66L30 56M46 50L38 40M50 62L62 56M42 72L52 70', null],
];
const berry = (colour: string): Shape[] => [
  ['M50 36C50 26 54 18 62 12', null], [petal(52, 30, 26, 9, -62, 0.6), GREEN], [round(50, 60, 26), colour], ['M36 56C37 49 41 45 47 43', null],
];
const shell = (colour: string, foot: string): Shape[] => [
  ['M38 78L30 90H70L62 78Z', foot], ['M50 84C28 80 12 62 14 42C20 20 38 14 50 14C62 14 80 20 86 42C88 62 72 80 50 84Z', colour],
  ['M50 82V18M47 82L31 22M53 82L69 22M44 81L18 38M56 81L82 38', null],
];
const stone = (colour: string): Shape[] => [['M18 60C14 40 32 24 54 24C76 24 90 42 84 60C80 76 62 80 46 80C30 80 21 74 18 60Z', colour], ['M34 44C40 37 48 34 57 35', null]];
const nut = (colour: string, cap: string): Shape[] => [
  ['M28 44C26 68 38 84 50 92C62 84 74 68 72 44Z', colour], ['M22 46C22 28 36 20 50 20C64 20 78 28 78 46C62 52 38 52 22 46Z', cap], ['M50 20C50 14 53 10 58 7', null], ['M36 34L42 42M48 30L54 40M62 32L66 40', null],
];

export const SHAPES: Record<string, Shape[]> = {
  'pomme-pin': [['M50 10C74 26 80 58 66 80C58 90 42 90 34 80C20 58 26 26 50 10Z', '#A9764A'], ['M34 32C44 40 56 40 66 32M27 48C42 58 58 58 73 48M27 64C42 74 58 74 73 64M50 38V54M38 54V70M62 54V70M50 70V86', null]],
  'plume-geai': feather('#EADCCB', '#4F8FD0'),
  bille: [[round(50, 52, 34), '#8CC7DD'], ['M28 66C40 34 58 76 74 36C80 52 74 72 58 80C46 84 34 78 28 66Z', '#E58A4E'], ['M30 42C33 34 39 29 46 27', null]],
  'galet-perce': [...stone('#C9C3B8'), [round(58, 54, 10, 8), '#6F675D']],
  gui: [['M50 8V44M50 44L26 58M50 44L74 58', null], [petal(50, 44, 40, 9, -118), GREEN], [petal(50, 44, 40, 9, 118), GREEN], [petal(50, 44, 40, 9, -158), GREEN], [petal(50, 44, 40, 9, 158), GREEN], [round(42, 50, 8), '#FFFBEF'], [round(58, 50, 8), '#FFFBEF'], [round(50, 60, 8), '#FFFBEF']],
  cle: [['M30 14A20 20 0 1 0 44 50L74 82L82 74L76 68L82 62L74 54L68 60L52 42A20 20 0 0 0 30 14Z', '#D3A145'], [round(33, 33, 8), '#F5F7F4']],
  eglantine: [['M50 34C50 24 54 14 62 8', null], [petal(52, 26, 26, 9, -62, 0.6), GREEN], ['M50 86L38 95L43 82M50 86L62 95L57 82M50 86V97', null], [round(50, 58, 19, 28), '#D9482F'], ['M39 54C40 46 43 41 47 39', null]],
  'feuille-givree': leaf('#CFE3EC'),
  bouton: [[round(50, 52, 36), '#C86B4A'], [round(50, 52, 26), '#DB8464'], [round(42, 44, 4.5), '#5B2E1D'], [round(58, 44, 4.5), '#5B2E1D'], [round(42, 60, 4.5), '#5B2E1D'], [round(58, 60, 4.5), '#5B2E1D']],
  lichen: [['M14 78C30 68 70 68 86 78L80 90H20Z', WOOD], ['M24 66C10 56 18 38 32 42C32 24 52 18 60 32C76 26 88 42 78 54C86 66 74 76 62 70C54 80 38 80 34 70C30 72 26 70 24 66Z', '#B9C98A'], ['M38 54C42 48 50 48 52 54M58 48C62 44 68 46 68 52', null]],
  pompon: [...around(12, (turn) => [petal(50, 52, 38, 12, turn, 1), turn % 60 ? '#E5646E' : '#F6B9B4']), [round(50, 52, 13), '#E5646E']],
  'patte-renard': [['M50 52C64 52 72 66 68 78C62 88 38 88 32 78C28 66 36 52 50 52Z', '#8A5A3C'], [round(26, 46, 8, 11), '#8A5A3C'], [round(41, 28, 8, 12), '#8A5A3C'], [round(59, 28, 8, 12), '#8A5A3C'], [round(74, 46, 8, 11), '#8A5A3C']],
  chaton: [['M34 94C44 68 52 40 66 10', null], [petal(42, 74, 30, 11, -30, 0.8), '#E9E4D8'], [petal(50, 54, 30, 11, 60, 0.8), '#E9E4D8'], [petal(56, 38, 28, 10, -34, 0.8), '#E9E4D8']],

  paquerette: flower(12, '#FFFDF6', '#F2B93B', { wide: 6 }),
  violette: flower(5, '#8A6BC4', '#F2C648', { wide: 15 }),
  'plume-pie': feather('#3F4A5E', '#3E8C93'),
  escargot: [['M50 18A34 34 0 1 0 84 54L90 84H56', '#D9A066'], ['M50 86A34 34 0 1 1 84 52A25 25 0 1 1 34 54A17 17 0 1 1 66 56A9 9 0 1 1 50 54', null]],
  'ruban-bleu': [['M46 48L30 92L42 84L50 94L56 50Z', '#5B9BD6'], ['M54 48L72 90L62 84L52 92L48 50Z', '#7DB3E3'], ['M50 44C36 18 12 20 12 38C12 56 36 58 50 44Z', '#5B9BD6'], ['M50 44C64 18 88 20 88 38C88 56 64 58 50 44Z', '#7DB3E3'], [round(50, 44, 8), '#5B9BD6']],
  cerisier: flower(5, '#F8CBD6', '#D9627F', { wide: 16 }),
  trefle: [stem, ...around(4, (turn) => [petal(50, 46, 34, 18, turn, 1.15), GREEN], 45)],
  pissenlit: [['M50 44C52 64 49 80 46 94', null], [round(50, 38, 28), '#FBF7EC'], ['M50 38V14M50 38L68 20M50 38L74 38M50 38L66 56M50 38L34 56M50 38L26 38M50 38L32 20', null], [round(50, 38, 6), '#B98B52']],
  muguet: [[petal(38, 92, 80, 17, -10, 0.6), GREEN], ['M44 92C46 60 56 30 78 20', null], ...([[56, 48], [64, 36], [76, 28], [52, 62]] as const).map(([x, y]): Shape => [`M${x} ${y}C${x + 11} ${y} ${x + 11} ${y + 12} ${x + 12} ${y + 15}H${x - 12}C${x - 11} ${y + 12} ${x - 11} ${y} ${x} ${y}Z`, '#FFFDF6'])],
  'de-coudre': [['M30 80C32 50 34 22 50 20C66 22 68 50 70 80Z', '#C8CDD2'], ['M26 78H74V88H26Z', '#E3E6E9'], ['M42 36H43M50 32H51M58 36H59M40 48H41M50 46H51M60 48H61M39 60H40M50 60H51M61 60H62', null]],
  bourgeon: [['M50 94C50 80 50 74 50 66', null], [petal(50, 74, 62, 26, 0, 0.5), '#9CC06A'], [petal(50, 74, 44, 16, -16, 0.6), '#C98C5A'], [petal(50, 74, 44, 16, 16, 0.6), '#C98C5A']],
  'caillou-blanc': stone('#FAF7F0'),
  myosotis: flower(5, '#7FB2E5', '#F6D65B', { wide: 14, long: 24 }),

  coque: shell('#EBD3B0', '#D8B588'),
  fraise: [['M50 30C50 20 54 14 60 9', null], ['M50 90C28 76 20 54 28 40C36 28 64 28 72 40C80 54 72 76 50 90Z', '#DB3F3A'], ['M50 40L34 28L46 32L50 20L54 32L66 28Z', GREEN], ['M40 52V55M58 50V53M50 62V65M40 70V73M60 68V71', null]],
  coquelicot: flower(4, '#E2482F', '#37302E', { wide: 24, long: 29, blunt: 1.15 }),
  patelle: [['M10 78C24 66 36 36 48 24C60 34 76 64 90 78C70 88 30 88 10 78Z', '#C9B08C'], ['M48 24L26 80M48 24L42 85M48 24L58 85M48 24L74 81', null]],
  'verre-poli': [['M24 40C34 22 58 20 76 32C86 44 78 72 60 80C40 84 18 66 24 40Z', '#8FCBB2'], ['M38 44C44 37 52 35 60 37', null]],
  'mue-cigale': [['M34 40C26 60 34 86 50 92C66 86 74 60 66 40Z', '#D9A867'], ['M30 30C32 16 68 16 70 30C70 42 30 42 30 30Z', '#C98F4C'], ['M36 56H64M37 68H63M42 80H58M30 44L14 38M70 44L86 38M32 56L16 62M68 56L84 62', null]],
  lavande: [['M50 94V20', null], [petal(50, 82, 24, 6, 40, 0.6), GREEN], ...([22, 34, 46, 58] as const).flatMap((y): Shape[] => [[petal(50, y + 8, 18, 7, -55), '#9B86D0'], [petal(50, y + 8, 18, 7, 55), '#9B86D0']]), [petal(50, 28, 18, 7, 0), '#9B86D0']],
  'plume-colvert': feather('#D8D3C6', '#2F7F69'),
  'saint-jacques': shell('#F0B79B', '#E39A78'),
  epi: [['M46 94C48 70 50 50 52 16', null], ...([30, 44, 58] as const).flatMap((y): Shape[] => [[petal(50, y + 14, 24, 8, -32), '#E8BE57'], [petal(50, y + 14, 24, 8, 32), '#E8BE57']]), [petal(51, 32, 24, 7, 3), '#E8BE57']],
  'galet-coeur': [['M50 86C22 66 12 50 16 34C22 18 42 18 50 34C58 18 78 18 84 34C88 50 78 66 50 86Z', '#B8B4B0'], ['M26 42C27 35 31 31 37 30', null]],
  grelot: [['M42 20A8 8 0 1 1 58 20', null], [round(50, 54, 32), '#E3B23C'], ['M18 54H82', null], ['M50 64V84', null], [round(50, 64, 5), '#5B3A14']],
  mure: [['M50 30C50 20 54 14 60 9', null], ...([[38, 42], [54, 38], [66, 46], [34, 57], [50, 54], [65, 61], [42, 71], [57, 73], [50, 85]] as const).map(([x, y]): Shape => [round(x, y, 10), '#4A3266']), ['M50 34L36 26L47 27L50 18L54 27L65 26Z', GREEN]],

  gland: nut('#C99A54', '#8C5F35'),
  marron: [['M14 52C14 30 32 18 50 18C68 18 86 30 86 52C86 74 68 84 50 84C32 84 14 74 14 52Z', '#8A4524'], ['M30 70C38 58 62 58 70 70C64 80 58 84 50 84C42 84 36 80 30 70Z', '#E8CFA6'], ['M28 42C32 34 38 30 46 29', null]],
  erable: [['M50 94V66', null], ['M50 72L30 76L34 66L12 56L20 50L14 32L28 36L32 28L42 42L38 18L46 24L50 8L54 24L62 18L58 42L68 28L72 36L86 32L80 50L88 56L66 66L70 76Z', '#DF6B34'], ['M50 72V30M50 66L28 48M50 66L72 48', null]],
  samare: [['M46 66C40 40 20 18 10 26C6 40 24 64 44 72Z', '#D9B36C'], ['M54 66C60 40 80 18 90 26C94 40 76 64 56 72Z', '#D9B36C'], [round(42, 72, 10), '#A8713F'], [round(58, 72, 10), '#A8713F'], ['M50 66V44', null]],
  noisette: [['M50 90C28 80 22 58 30 42H70C78 58 72 80 50 90Z', '#C1834A'], ['M22 50L26 30L36 36L42 20L50 34L58 20L64 36L74 30L78 50C62 42 38 42 22 50Z', GREEN]],
  'plume-faisan': feather('#C98D55', '#8A5230'),
  noix: [[round(50, 52, 34, 36), '#C99C66'], ['M50 16C44 38 56 64 50 88M34 34C28 44 40 52 32 66M66 34C72 44 60 52 68 66', null]],
  faine: [['M50 14L78 78C62 88 38 88 22 78Z', '#9A6236'], ['M50 14L56 84', null]],
  ginkgo: [['M50 94C50 80 49 72 50 62', null], ['M50 64C34 58 18 44 12 28C26 14 40 16 48 24L50 34L53 24C62 16 76 14 88 28C82 44 66 58 50 64Z', '#EFC443'], ['M50 62L26 26M50 62L38 20M50 62L62 20M50 62L74 26', null]],
  prunelle: berry('#4A5A8F'),
  'pince-linge': [['M38 10H48V92L40 84Z', '#D9AE72'], ['M62 10H52V92L60 84Z', '#C89858'], ['M34 42H66V50H34Z', '#A9B0B6']],
  silex: [['M20 66L30 30L54 14L78 34L84 62L58 86L34 82Z', '#7C7772'], ['M30 30L50 44L54 14M50 44L84 62M50 44L34 82', null]],
  ecorce: [['M26 12L66 8L76 30L70 56L78 90L34 92L24 66L30 40Z', WOOD], ['M38 18C34 38 46 48 38 82M52 14C56 34 46 54 56 84M64 24C60 40 70 58 64 80', null]],
};
