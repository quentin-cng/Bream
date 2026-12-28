// The words of Progrès; taken into src/words.ts.
import { plural } from '../../numbers';
import { ENOUGH } from '../../rules/brisk';

const _ = '\u00a0';

const stretches = <T>(day: T, week: T, month: T, year: T) => ({ day, week, month, year });

export const wordsProgress = (health: string) => ({
  kind: 'Ce que tu regardes',
  kinds: { steps: 'Pas', distance: 'Distance', energy: 'Calories', minutes: 'Exercice', weight: 'Poids' },
  none: 'Tes pas s’afficheront ici dès qu’il y en aura à lire.',

  period: 'Période',
  ranges: stretches('Jour', 'Semaine', 'Mois', 'Année'),
  earlier: stretches('Jour d’avant', 'Semaine d’avant', 'Mois d’avant', 'Année d’avant'),
  later: stretches('Jour d’après', 'Semaine d’après', 'Mois d’après', 'Année d’après'),
  ago: (n: number) => (n === 0 ? 'Aujourd’hui' : n === 1 ? 'Hier' : `Il y a ${n}${_}jours`),
  // Over the average of a stretch: it is of whole days, so a today that lies in it is left out.
  average: (from: string, to: string, today: string) => (from <= today && today <= to ? 'Moyenne par jour, sans aujourd’hui' : 'Moyenne par jour'),
  today: 'Aujourd’hui',
  nothing: 'Aucune donnée',
  than: stretches('la veille', 'la semaine d’avant', 'le mois d’avant', 'l’année d’avant'),
  // An average against that of the stretch before. `older`: neither of the two is the present one. Amounts that are written the same are the same.
  against: (difference: number, write: (amount: number) => string, range: 'day' | 'week' | 'month' | 'year', older: boolean): { text: string; way: 'up' | 'down' | null } => {
    const than = (older ? stretches('la veille', 'la semaine d’avant', 'le mois d’avant', 'l’année d’avant') : stretches('la veille', 'la semaine passée', 'le mois passé', 'l’année passée'))[range];
    const amount = write(Math.abs(difference));
    if (amount === write(0)) return { text: `Comme ${than}`, way: null };
    return { text: `${amount} de ${difference > 0 ? 'plus' : 'moins'} que ${than}`, way: difference > 0 ? 'up' : 'down' };
  },
  // For whoever wants no numbers: how a stretch compares with the one before, from far less to far more.
  compared: (step: number, than: string) => `${['Moins que', 'Un peu moins que', 'À peu près comme', 'Un peu plus que', 'Bien plus que'][step + 2]} ${than}`,
  usual: (step: number) => ['Moins que ta moyenne', 'Un peu sous ta moyenne', 'Dans ta moyenne', 'Un peu plus que ta moyenne', 'Bien plus que ta moyenne'][step + 2],
  alone: stretches('Ta journée', 'Ta semaine', 'Ton mois', 'Ton année'),
  walked: 'Tu as marché',

  goal: { reached: 'Objectif atteint', missed: 'Objectif non atteint', under: 'Sous l’objectif', open: 'En cours' },
  line: (n: string) => `Ligne de ton objectif${_}: ${n} pas`,
  perDay: (month: string) => `${month}, par jour`,
  onAverage: 'par jour en moyenne',
  hours: (from: number) => `De ${from}${_}h à ${from + 1}${_}h`,
  hour: (at: number) => `${at}${_}h`,
  future: 'à venir',

  total: 'Total',
  best: 'Meilleur jour',
  goalDays: 'Jours à l’objectif',
  // `wanted`: the days a week asks for. More than that are told alone, « 6 sur 5 » would read as a mistake.
  goalDaysOf: (reached: number, wanted: number | null) => (wanted !== null && reached <= wanted ? `${reached} sur ${wanted}` : `${reached}${_}${plural(reached, 'jour', 'jours')}`),
  // Why a week asks for fewer than seven.
  rests: (n: number) => `7${_}jours dont ${n} de repos`,
  brisk: 'Marche rapide',
  // The minutes of a week against what is advised to adults.
  advised: (minutes: number) => (minutes >= ENOUGH
    ? { done: true, text: `Les ${ENOUGH} conseillées sont faites` }
    : { done: false, text: `L’OMS en conseille ${ENOUGH}` }),
  walks: 'Marches',
  floors: 'Étages',
  of: (have: string, need: string) => `${have} sur ${need}`,

  records: {
    title: 'Tes records',
    day: 'Meilleur jour',
    week: 'Meilleure semaine',
    month: 'Meilleur mois',
    series: 'Plus longue série',
    walk: 'Plus longue marche',
    aDay: (n: string) => `${n} par jour`,
    days: (n: number) => `${n}${_}${plural(n, 'jour', 'jours')} de suite`,
  },

  walk: {
    title: 'Tes marches',
    all: 'Tout voir',
    first: 'Ta première marche s’affichera ici.',
    older: 'Voir les plus anciennes',
    pace: 'Allure',
    gpx: 'Exporter le chemin (GPX)',
    perKm: (pace: string) => `${pace}${_}par km`,
    way: 'Ton chemin',
    start: 'Départ',
    end: 'Arrivée',
    gone: 'Supprimer cette marche',
    ask: `Supprimer cette marche${_}?`,
    why: `Elle disparaît de Bream pour toujours. Tes pas restent comptés. Si elle est dans ${health}, elle y reste.`,
    yes: 'Supprimer',
    keep: 'La garder',
  },
});
