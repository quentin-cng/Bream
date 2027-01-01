import { fullDay, steps } from '../../numbers';

const _ = '\u00a0';

// « Léonie, Ficelle et le renard »: « Le renard » and « La loutre » are written small inside a sentence.
const all = (names: string[]) => {
  const said = names.map((name, i) => (i ? name.replace(/^L[ea] /, (article) => article.toLowerCase()) : name));
  return said.length < 2 ? said.join('') : `${said.slice(0, -1).join(', ')} et ${said[said.length - 1]}`;
};

export const wordsDrawings = {
  title: 'Tes dessins',
  count: (n: number, of: number, isle: string | null) => `${isle ? `${isle}\u00a0· ` : ''}${n} sur ${of}`,
  now: 'En ce moment',
  painted: 'Peints',
  toCome: 'À peindre',
  later: 'Plus tard',
  after: (n: number) => `encore ${n}${_}dessin${n > 1 ? 's' : ''}`,
  afterWhy: (n: number) => `S’ouvre quand tu auras peint encore ${n}${_}dessin${n > 1 ? 's' : ''}.`,
  afterGentle: 'S’ouvre quand tu auras peint encore un peu.',
  still: (n: number) => `encore ${steps(n)}${_}pas`,
  soon: 'se termine',
  soonWhy: 'Tes pas suffisent. Entre sur l’île pour voir ton dessin se peindre.',
  price: (n: number) => `${steps(n)}${_}pas`,
  waits: (feminine: boolean) => `${feminine ? 'Posée' : 'Posé'}, attend son tour`,
  lives: (names: string[]) => `${all(names)} y ${names.length > 1 ? 'habitent' : 'habite'}`,
  comes: (names: string[]) => `${all(names)} ${names.length > 1 ? 'viendront' : 'viendra'} y habiter`,
  since: (day: string, today: string) => {
    if (day === today) return 'Depuis aujourd’hui';
    const full = fullDay(day);
    return `Depuis le ${day.slice(0, 4) === today.slice(0, 4) ? full.slice(0, -5) : full}`;
  },
  onHouse: 'Elle se pose sur ta maison.',
  // What it costs in one's own days: days is the price over a usual day.
  days: (days: number) => {
    if (days < 0.75) return 'Moins d’une de tes journées';
    const n = Math.round(days);
    return n <= 1 ? 'Environ une de tes journées' : `Environ ${n}${_}de tes journées`;
  },
  daysGentle: (days: number) => (days < 0.75 ? 'Moins d’une de tes journées' : days < 1.5 ? 'Environ une de tes journées' : 'Plusieurs de tes journées'),
  go: 'Aller sur l’île',
};
