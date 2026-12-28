// The words of the walking plan: its card on the first screen, its row in Profil, its page.
const _ = '\u00a0';

export const wordsPlan = {
  name: 'Plan de marche',
  walk: (minutes: number) => `Marche de ${minutes}${_}minutes`,
  brisk: (minutes: number) => (minutes ? `dont ${minutes}${_}min de marche rapide` : 'à ton allure'),
  noTime: (minutes: number) => `Pas le temps${_}? ${minutes}${_}minutes comptent${_}aussi`,
  little: `Une petite marche compte aussi, une${_}fois par semaine`,
  rather: (minutes: number) => `Plutôt ${minutes}${_}minutes`,
  week: (week: number) => `Semaine${_}${week}`,

  offer: 'Un plan pour marcher plus',
  offerWhy: `Trois marches par semaine, à ton${_}rythme.`,
  away: 'Ne plus proposer ce plan',
  over: 'Huit semaines faites',
  overNext: 'Choisis la suite',
  row: (week: number) => `Semaine${_}${week}`,
  rowOver: 'Terminé',

  what: [
    'Trois marches par semaine pendant huit semaines, un peu plus longues et un peu plus rapides à mesure.',
    `La suivante t’attend${_}: rien n’est manqué, rien n’est à rattraper.`,
  ],
  fast: `Marche rapide${_}: un bon pas, 100${_}pas par minute ou plus, où tu peux encore parler.`,
  pain: `Une douleur, un essoufflement inhabituel${_}? Arrête-toi et demande l’avis de ton${_}médecin.`,
  level: 'Ton niveau',
  levels: (level: number) => `Niveau ${level}`,
  who: { 1: 'Pour qui marche peu aujourd’hui.', 2: 'Pour qui marche déjà un peu chaque jour.', 3: 'Pour qui marche déjà beaucoup.' },
  suggested: 'Proposé d’après tes pas.',
  suggestedGentle: 'Proposé d’après ta marche.',
  remind: 'Me rappeler de marcher',
  weeks: 'Les huit semaines',
  two: '2 marches',
  long: '1 longue',
  minutes: (n: number) => `${n}${_}min`,
  rapid: 'dont rapide',
  states: { past: 'derrière toi', now: (done: number, small: boolean) => `en cours, ${done} sur 3 faites${small ? ', dont une petite marche' : ''}`, next: 'à venir' },
  says: (week: number, state: string, short: number, shortBrisk: number, long: number, longBrisk: number) => {
    const of = (minutes: number, brisk: number) => `${minutes} minutes${brisk ? ` dont ${brisk} de marche rapide` : ''}`;
    return `Semaine ${week}, ${state}. Deux marches de ${of(short, shortBrisk)}, une de ${of(long, longBrisk)}.`;
  },
  begin: 'Commencer le plan',
  back: 'Revenir à ta marche',
  waits: 'Marche du jour faite. La suivante t’attend.',
  long_ago: 'Ta dernière marche du plan date de plus de deux semaines.',
  again: (week: number) => `Refaire la semaine${_}${week}`,
  finished: 'Les huit semaines sont faites',
  all: (walks: number, time: string) => `${walks}${_}${walks < 2 ? 'marche' : 'marches'}, ${time} en tout.`,
  up: (level: number) => `Passer au niveau ${level}`,
  stay: 'Garder les marches de la semaine 8',
  stop: 'Arrêter le plan',
  stopAsk: `Arrêter le plan${_}?`,
  stopWhy: 'Tes marches restent gardées. Tu pourras recommencer quand tu veux.',
  keep: 'Garder mon plan',
};
