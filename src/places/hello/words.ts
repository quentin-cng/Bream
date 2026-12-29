// The words of the first start.
import { duration, plural, steps } from '../../numbers';

const _ = '\u00a0';

// What the walking a goal asks for comes to, at 100 steps a minute.
function more(extra: number): string {
  const minutes = Math.round(Math.abs(extra) / 100);
  if (!minutes) return 'à peu près ce que tu fais déjà';
  const long = minutes < 60 ? `${minutes}${_}${plural(minutes, 'minute', 'minutes')}` : duration(minutes);
  return `environ ${long} de marche de ${extra > 0 ? 'plus' : 'moins'} que${_}d’habitude`;
}

// The drawings one can begin with, and how each is called there.
type Yours = { your: string; it: string; to: string; painted: string; over: string };
const il = { it: 'il', to: 'le', painted: 'peint', over: 'fini' };
export const FIRST: Record<string, Yours> = {
  prairie: { your: 'Ta prairie', it: 'elle', to: 'la', painted: 'peinte', over: 'finie' },
  puits: { your: 'Ton puits', ...il },
  etal: { your: 'Ton étal', ...il },
};

export const wordsHello = (health: string) => ({
  head: 'Tu marches,\nton île grandit.',
  text: 'Chaque pas peint un bout de ton monde.\nÀ ton rythme, sans pression.',
  begin: 'Commencer',
  next: 'Continuer',
  skip: 'Passer',
  bar: 'Avancement',
  why: {
    head: `Qu’est-ce qui t’amène${_}?`,
    text: 'Plusieurs réponses possibles.',
    of: { weight: 'Perdre du poids', more: 'Bouger plus', head: 'Me vider la tête', shape: 'Garder la forme', heart: 'Prendre soin de mon cœur' },
  },
  choice: {
    head: 'Ton premier dessin',
    text: `Choisis-en un${_}: tes pas vont le peindre.`,
    needs: (n: number) => `${steps(n)}${_}pas`,
    lay: (the: string) => `Poser ${the}`,
  },
  health: {
    head: 'Ton téléphone compte déjà tes pas', // for whoever has an island already
    waits: (your: string) => `${your} attend tes pas`,
    text: `Ton téléphone les compte déjà. Bream les lit dans ${health}, et n’envoie rien à personne.`,
    reads: { steps: 'Pas', distance: 'Distance', energy: 'Énergie' },
    link: `Relier ${health}`,
    busy: 'Un instant…',
    later: 'Plus tard',
  },
  paint: {
    done: ({ your, painted }: Yours) => `${your} est ${painted}${_}!`,
    going: ({ your }: Yours) => `${your} se peint`,
    kept: ({ your }: Yours) => `${your} garde sa place`,
    walked: (n: number, needed: number, who: string | null) =>
      `Tu as déjà fait ${steps(n)}${_}pas aujourd’hui. Il en fallait ${steps(needed)}${who ? `, et ${who} a emménagé` : ''}.`,
    enough: (who: string | null) => `Tes pas d’aujourd’hui ont suffi.${who ? ` ${who} a emménagé.` : ''}`,
    come: `Regarde${_}: tes pas d’aujourd’hui arrivent.`,
    some: (n: number) => `Tu as fait ${steps(n)}${_}pas aujourd’hui, et ils sont déjà dessus.`,
    gentle: 'Tes pas d’aujourd’hui sont déjà dessus.',
    left: (n: number, { it, over }: Yours) => `Encore ${steps(n)}${_}pas, et ${it} est ${over}`,
    spare: (n: number) => `${steps(n)}${_}pas en réserve pour la suite`,
    rest: 'Le reste attend ton prochain dessin',
    first: ({ to }: Yours) => `Tes premiers pas vont ${to} peindre.`,
    later: 'Relie tes pas quand tu veux, depuis l’accueil. La couleur viendra à ce moment-là.',
  },
  goal: {
    head: 'Ton objectif, chaque jour',
    usual: ['D’habitude, tu fais environ ', '.'] as const,
    count: (n: number) => `${steps(n)}${_}pas`,
    more,
    stays: 'Tu peux le changer quand tu veux.',
  },
  choose: {
    text: 'Tu pourras le changer quand tu veux.',
    of: [[3000, 'En douceur'], [5000, 'Un peu chaque jour'], [7500, 'D’un bon pas']] as const,
    aDay: (n: number) => `${steps(n)}${_}pas`,
  },
  remind: {
    head: `Quel est ton bon moment${_}?`,
    text: 'Un petit mot par jour, pas davantage.',
    morning: 'Le matin',
    noon: 'Le midi',
    work: 'Après le travail',
    evening: 'Le soir',
    none: 'Pas de rappel',
  },
});
