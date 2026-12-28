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
    of: { weight: 'Perdre du poids', more: 'Bouger plus', heart: 'Prendre soin de mon cœur', head: 'Me vider la tête', shape: 'Garder la forme' },
  },
  health: {
    head: 'Ton téléphone compte déjà tes pas',
    text: `Bream les lit dans ${health}, aussi ceux d’avant Bream, pour partir de ton vrai rythme.`,
    reads: { steps: 'Tes pas', distance: 'Ta distance et tes étages', energy: 'Ton énergie et tes minutes d’exercice' },
    stays: 'Rien n’est envoyé à Bream ni à personne.',
    link: `Relier ${health}`,
    busy: 'Un instant…',
    later: 'Plus tard',
  },
  goal: {
    head: 'Ton rythme est le bon point de départ',
    usual: [`Ces dernières semaines, tu as fait environ `, ' par jour.'] as const,
    count: (n: number) => `${steps(n)}${_}pas`,
    aim: 'Ton objectif, chaque jour',
    more,
    stays: 'L’objectif évolue avec toi, jamais tout seul. Tu peux le changer quand tu veux.',
    waiting: (n: number) => `Déjà ${steps(n)}${_}pas aujourd’hui${_}: ils attendent ton île.`,
  },
  choose: {
    head: `Par quoi veux-tu commencer${_}?`,
    text: 'Tu pourras le changer à tout moment.',
    of: [[3000, 'En douceur'], [5000, 'Un peu chaque jour'], [7500, 'D’un bon pas']] as const,
    aDay: (n: number) => `${steps(n)}${_}pas par jour`,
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
  ready: {
    head: 'Ton île t’attend',
    text: 'Choisis un dessin et pose-le sur ton île. Tes pas le peignent.',
    waiting: 'pas aujourd’hui, prêts à peindre',
    gentle: 'Tes pas d’aujourd’hui sont déjà là, prêts à peindre.',
    first: 'Choisir mon premier dessin',
    again: 'Voir mon île', // for whoever had one before
  },
});
