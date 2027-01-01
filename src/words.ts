// Every French word outside the island. One block a place. *tu*, « ’ », and a space that does not break before ? ! : » and between a number and
// its unit (written \u00a0). Numbers and dates come from numbers.ts. For adults: calm, exact, never a reproach, never a promise of kilos.
import { Platform } from 'react-native';

import { clock, distance, duration, plural, steps } from './numbers';
import { wordsDrawings } from './places/drawings/words';
import { wordsFinds } from './places/finds/words';
import { wordsFriends } from './places/friends/words';
import { wordsHello } from './places/hello/words';
import { wordsPlan } from './places/plan/words';
import { wordsProfile, wordsReminders } from './places/profile/words';
import { wordsProgress } from './places/progress/words';
import { wordsWeight } from './places/weight/words';
import type { ChallengeKind } from './rules/challenge';
import type { News } from './rules/news';

const _ = '\u00a0';
const ANDROID = Platform.OS === 'android';
const HEALTH = ANDROID ? 'Santé Connect' : 'Apple Santé';

const capital = (text: string) => text[0].toUpperCase() + text.slice(1);
const km = (metres: number) => distance(metres).replace(',0', '');

export const words = {
  bar: { home: 'Accueil', progress: 'Progrès', island: 'Île', friends: 'Amis', profile: 'Profil', enter: 'Entrer sur ton île' },
  health: HEALTH,
  drawings: wordsDrawings,
  finds: wordsFinds,
  example: 'Exemple',
  weight: wordsWeight,
  back: 'Retour',
  close: 'Fermer',
  progress: wordsProgress(HEALTH),
  plan: wordsPlan,

  home: {
    date: capital,
    hello: (name: string, hour: number) => `${hour >= 18 || hour < 5 ? 'Bonsoir' : 'Bonjour'}${name ? ` ${name}` : ''}`,
    today: 'pas aujourd’hui',
    of: ['pas sur ', ' aujourd’hui'],
    reached: 'Objectif atteint',
    over: (goal: number) => `· ${steps(goal)}`,
    says: (walked: number, goal: number | null) => `${steps(walked)} pas aujourd’hui${goal === null ? '' : walked >= goal ? `, objectif de ${steps(goal)} atteint` : ` sur ${steps(goal)}`}`,
    // For whoever wants no numbers: the share of the goal.
    gentle: (share: number) =>
      share >= 1 ? 'Objectif atteint' : share >= 0.75 ? 'Tu y es presque' : share >= 0.4 ? 'Tu as fait la moitié du chemin' : share >= 0.08 ? 'Ta journée a commencé' : 'La journée est à toi',
    walk: 'Partir en balade',
    walkWhy: 'Ta sortie peint ton île en direct.', // until the first walk is kept
    // The button and the line under it, about today: the walk of the plan, or one's moment.
    ofDay: {
      due: (minutes: number) => `Marche du jour · ${minutes}${_}min`,
      plain: 'Marche du jour', // for whoever wants no numbers
      nth: (week: number, nth: number) => `Semaine${_}${week} · marche ${nth} sur 3`,
      mine: (nth: number) => `C’est ton moment · marche ${nth} sur 3`,
      done: (done: number) => `Marche du jour faite · ${done} sur 3 cette semaine`,
      moment: (part: string) => `C’est ton moment${_}: ${part}`,
      parts: { morning: 'le matin', noon: 'le midi', afternoon: 'l’après-midi', work: 'après le travail', evening: 'le soir' },
    },
    ask: {
      head: `Quand marches-tu le mieux${_}?`,
      away: 'Ne plus poser cette question',
      noted: (hour: number, minute: number) => `C’est noté${_}: ${minute ? clock(hour, minute) : `${hour}${_}h`}`,
    },
    going: (time: string) => `En marche · ${time}`,
    paused: 'Marche en pause',
    facts: { distance: 'Distance', energy: 'Calories', time: 'Exercice' },
    pill: {
      name: (id: string) => capital(piece(id).the),
      paint: (id: string) => `Peindre ${piece(id).the}`,
      still: (_id: string, n: number) => `encore ${steps(n)}${_}pas`,
      soon: 'se termine',
      choose: 'Choisis un dessin',
      all: 'Tout est peint',
      spare: (n: number) => `${steps(n)}${_}pas en réserve`,
      came: (n: number) => `+${steps(n)}${_}pas`,
      since: 'depuis la dernière fois',
    },
    back: {
      head: `Te revoilà${_}!`,
      steps: (n: number) => `Rien n’est perdu${_}: tes ${steps(n)}${_}pas sont pour ton île.`,
      gentle: `Rien n’est perdu${_}: tous tes pas sont pour ton île.`,
      none: 'Ton île t’attendait.',
    },
    streak: {
      days: (n: number) => `${n}${_}${plural(n, 'jour', 'jours')}`,
      row: (n: number) => `${n}${_}${plural(n, 'jour', 'jours')} de suite`,
      says: (n: number) => `Série de ${n} ${plural(n, 'jour', 'jours')}`,
      head: (n: number) => (n === 0 ? 'Ta série' : n === 1 ? 'Un jour de suite' : `${n}${_}jours de suite`),
      day: (goal: number | null) => `Un jour compte quand tu atteins ton objectif${goal === null ? '' : `${_}: ${steps(goal)}${_}pas`}.`,
      rest: (n: number) => (n === 0 ? 'Un jour sans l’atteindre termine la série.' : n === 1 ? 'Ton jour de repos par semaine se prend tout seul.' : `Tes ${n}${_}jours de repos par semaine se prennent tout seuls.`),
      whole: (wanted: number) => `Une semaine est réussie quand tu atteins ton objectif ${wanted === 7 ? `les 7${_}jours` : `${wanted}${_}jours sur 7`}.`,
      left: (n: number, of: number) =>
        of === 1 ? (n <= 0 ? 'Cette semaine, ton jour de repos est pris.' : 'Cette semaine, tu l’as encore.')
          : n <= 0 ? 'Cette semaine, tes jours de repos sont pris.' : `Cette semaine, il t’en reste ${n}.`,
      ok: 'D’accord',
    },
    week: {
      title: 'Cette semaine',
      of: (n: number, wanted: number) => `${n}${_}${plural(n, 'jour', 'jours')} sur ${wanted}`,
      full: 'Semaine réussie',
      rests: (n: number) => `${n}${_}${plural(n, 'jour', 'jours')} de repos par semaine, ta série continue`,
      states: { reached: 'objectif atteint', rest: 'jour de repos', open: 'objectif non atteint', today: 'en cours', future: 'à venir', before: 'avant ton objectif' },
    },
    link: {
      head: 'Tu marches, ton île grandit.',
      text: `Relie ${HEALTH} pour que tes pas la peignent.`,
      key: `Relier ${HEALTH}`,
      busy: 'Un instant…',
      first: 'Voir l’île d’abord',
    },
    // From Android 14 on Santé Connect counts by itself, beginning when the first app may read: nothing yet is nobody's fault.
    nothing: ANDROID && Number(Platform.Version) >= 34 ? {
      head: 'Pas encore de pas',
      text: `${HEALTH} les compte à partir de maintenant. Marche un peu, ils arrivent ici.`,
    } : {
      head: 'Aucun pas à lire',
      // Below that most often no app writes them there: Samsung Health does only when it is told to.
      text: ANDROID ? 'Vérifie qu’une appli, comme Samsung Health, écrit tes pas dans Santé Connect, et que Bream peut les lire.'
        : 'Dans l’app Santé, touche ta photo, puis Apps, Bream, et autorise la lecture.',
      action: `Ouvrir ${ANDROID ? HEALTH : 'Santé'}`,
    },
    install: { head: 'Il te faut Santé Connect', text: 'C’est l’appli de Google où ton téléphone range tes pas.', action: 'L’installer' },
    none: { head: 'Cet appareil ne compte pas les pas', text: 'Ton île s’ouvre quand même.' },
    error: { head: `${HEALTH} ne répond pas`, text: 'Tes pas y sont toujours.', action: 'Réessayer' },
    painted: {
      head: (id: string) => `${capital(piece(id).the)} est ${piece(id).done}`,
      moves: (name: string) => `${name} emménage sur ton île.`,
      next: 'Choisir la suite',
      look: 'Aller voir',
      later: 'Plus tard',
    },
  },

  goal: {
    further: 'Tu marches plus qu’avant',
    nearer: 'Un objectif plus proche de toi',
    usual: (n: number) => `D’habitude, tu fais ${steps(n)}${_}pas par jour.`,
    offer: (n: number) => `${steps(n)}${_}pas par jour${_}?`,
    take: 'C’est bon pour moi',
    other: 'En choisir un autre',
    stay: (n: number) => `Rester à ${steps(n)}`,
    title: 'Ton objectif',
    unit: 'pas par jour',
    less: 'Moins de pas',
    more: 'Plus de pas',
    set: 'Enregistrer',
    slowly: 'Un objectif juste au-dessus de ton habitude se tient mieux qu’un grand.',
  },

  walk: {
    title: `On y va${_}?`,
    finish: (id: string) => `Finir ${piece(id).the}`,
    goal: 'Atteindre mon objectif',
    about: (n: number) => `${steps(n)}${_}pas · environ ${duration(Math.max(1, Math.round(n / 100)))}`,
    aboutTime: (n: number) => `environ ${duration(Math.max(1, Math.round(n / 100)))}`, // for whoever wants no numbers of steps
    freely: 'Librement',
    freelyWhy: 'Tu t’arrêtes quand tu veux',
    other: 'Un autre but',
    // What a walk brings besides what it is for. id: the drawing; without it, the goal of the day.
    with: (time: string, id: string | null) => `${time}, ${id ? piece(id).the : `ton${_}objectif`} aussi`,
    enough: (n: number | null, goal: boolean, id: string | null) => {
      const what = [goal && `ton${_}objectif`, id && (goal ? piece(id).the : `finir ${piece(id).the}`)].filter(Boolean).join(' et ');
      return `${n === null ? '' : `environ ${steps(n)}${_}pas, `}assez pour ${what}`;
    },
    count: (n: number) => `${steps(n)}${_}pas`,
    way: 'Dessiner mon chemin',
    wayWhy: 'Il reste sur ton téléphone, tu peux l’effacer.',
    refused: 'Ton téléphone ne donne pas ta position à Bream.',
    settings: Platform.OS === 'android' ? 'Paramètres' : 'Réglages',
    begin: 'C’est parti',
    on: 'En marche',
    paused: 'En pause',
    rested: (since: string) => `En pause depuis ${since}`, // nobody walked any more: the last step was then
    brisk: 'Marche rapide',
    unit: 'pas',
    of: (n: number) => ['pas sur ', steps(n)],
    beyond: (n: number) => `${steps(n)}${_}pas atteints. Continue si tu veux.`,
    quiet: `Ton téléphone ne donne pas tes pas en direct. Ils arriveront par ${Platform.OS === 'android' ? HEALTH : 'Santé'}.`,
    time: 'Durée',
    distance: 'Distance',
    energy: 'Calories',
    reckoned: 'environ', // before a distance that is only reckoned from the steps
    far: (metres: number, about?: boolean) => (about ? `environ${_}${distance(metres)}` : distance(metres)),
    pause: 'Pause',
    resume: 'Reprendre',
    end: 'Terminer',
    small: 'Réduire, la marche continue',
    open: 'Revenir à ta marche',
    short: `Arrêter maintenant${_}?`,
    shortWhy: 'Moins d’une minute ne se garde pas. Tes pas comptent quand même.',
    stop: 'Arrêter',
    on2: 'Continuer la marche',
    pill: { done: (id: string) => `${capital(piece(id).the)} est ${piece(id).done}`, spare: (n: number) => `${steps(n)}${_}pas en réserve`, kept: 'Tes pas sont en réserve' },
    plan: {
      again: (week: number) => `Ça fait un moment${_}: refaire la semaine${_}${week}`,
      of: (minutes: number) => ['sur ', `${minutes}${_}min`],
      reached: 'Marche du plan faite. Continue si tu veux.',
      rapid: 'Minutes rapides',
      part: (n: number, of: number) => (n > of ? `${n}` : `${n} sur ${of}`),
      counted: (week: number, nth: number) => `Semaine${_}${week} · marche ${nth} sur 3`,
      whole: (week: number) => `Semaine${_}${week} · les 3 marches sont faites`,
      // Brisk minutes against those the plan asked for (rules/news.ts).
      more: (n: number, of: number) => `${n}${_}min de marche rapide, plus que les ${of} prévues.`,
      enough: (n: number) => `${n}${_}min de marche rapide, comme prévu.`,
      fewer: (n: number, of: number) => `${n}${_}min de marche rapide sur ${of}. La marche compte quand même.`,
      why: 'Ta réponse règle la suite de ton plan.',
      short: 'Pas tout à fait le temps prévu\u00a0: la marche du plan t’attend encore.',
      extra: 'Le plan compte une marche par jour. Celle-ci est en plus.',
      over: 'C’était la dernière marche des huit semaines.',
      felt: `C’était comment${_}?`,
      felts: { easy: 'Facile', good: 'Bien', hard: 'Dur' },
      hard: `Une semaine dure. La refaire${_}?`,
      easy: `Trois fois facile. Aller plus loin${_}?`,
      redo: 'La refaire',
      week: (n: number) => `Semaine${_}${n}`,
      finish: 'Terminer le plan',
    },
    done: {
      hello: (name: string) => (name ? `Bravo, ${name}` : 'Bravo'),
      // The news of a walk (rules/news.ts): the best one large, the next one under it as a sentence of its own. gentle: without a number.
      news: ({ id, nth, aim, time, gentle }: { id: string | null; nth: number; aim: number; time: string; gentle: boolean }): Record<News, [head: string, under: string]> => {
        const painted = id ? `${capital(piece(id).the)} est ${piece(id).done}` : '';
        const colour = id ? `${capital(piece(id).the)} prend des couleurs` : '';
        const week = gentle ? 'Les marches de ta semaine sont faites' : 'Tes 3 marches de la semaine sont faites';
        return {
          over: ['Ton plan est fini, bravo', 'Ton plan est fini.'],
          week: [week, `${week}.`],
          painted: [painted, `${painted}.`],
          first: ['Ta première marche', 'C’est ta première marche.'],
          goal: ['Ton objectif du jour est atteint', 'Ton objectif du jour est atteint.'],
          plan: gentle ? ['Une marche du plan, c’est fait', 'Elle compte pour ton plan.']
            : [`Marche ${nth} sur 3, c’est fait`, `Marche ${nth} sur 3 de ta semaine, c’est fait.`],
          aim: gentle ? ['Autant que prévu', 'Tu as marché autant que prévu.'] : [`${steps(aim)}${_}pas, c’est fait`, `Tes ${steps(aim)}${_}pas prévus sont faits.`],
          longest: ['Ta plus longue marche', 'C’est ta plus longue marche.'],
          colour: [colour, `${colour}.`],
          kept: ['Aucun pas n’est perdu', 'Aucun pas n’est perdu.'],
          time: gentle ? ['Une marche de plus', 'Une marche de plus.'] : [`${time} de marche`, `${time} de marche.`],
        };
      },
      moved: (who: string) => `${who} emménage.`,
      soon: (id: string) => `Tes prochains pas ${piece(id).done === 'peinte' ? 'la' : 'le'} finiront.`,
      name: (id: string) => capital(piece(id).the),
      painted: (id: string) => piece(id).done,
      left: (n: number) => `encore ${steps(n)}${_}pas`,
      spare: (n: number) => `${steps(n)}${_}pas en réserve`,
      kept: 'Tes pas sont en réserve',
      forNext: 'Pour ton prochain dessin',
      steps: 'Pas',
      energy: 'Calories',
      pace: 'Allure',
      perKm: '/km',
      quick: 'Marche rapide',
      today: (walked: number, goal: number | null) =>
        `Aujourd’hui${_}: ${steps(walked)}${_}pas${goal === null ? '' : walked >= goal ? ', objectif atteint' : ` sur ${steps(goal)}`}`,
      week: (n: number, advised: number) => `Cette semaine${_}: ${steps(n)}${_}min de marche rapide, ${advised}\u00a0conseillées`,
      way: 'Ton chemin',
      next: 'Continuer',
      choose: 'Choisir le prochain dessin',
      later: 'Plus tard',
    },
    names: { morning: 'Marche du matin', noon: 'Marche de midi', afternoon: 'Marche de l’après-midi', evening: 'Marche du soir' },
  },

  profile: wordsProfile(HEALTH),
  reminders: wordsReminders,
  hello: wordsHello(HEALTH),

  export: { name: 'Exporter mes données' },

  // For each group: its name, what counts, the unit after a number, and what a stamp of it asks for, said in full.
  stamps: {
    title: 'Succès',
    on: (when: string, date: boolean) => (date ? `Gagné le ${when}` : `Gagné ${when}`),
    notYet: 'Pas encore',
    next: 'Le plus proche',
    needs: (n: string, unit: string) => `${n}${_}${unit}`,
    toGo: (n: string, unit: string) => `Encore ${n}${_}${unit}`,
    atBest: (have: string, need: string) => `Au mieux${_}: ${have} sur ${need}`,
    groups: {
      jour: { name: 'Une journée', line: 'Tes pas en un seul jour', unit: (_n: number) => 'pas', asks: (n: number) => `${steps(n)}${_}pas en un jour` },
      eau: { name: 'Au fil de l’eau', line: 'Tous tes kilomètres', unit: (_n: number) => 'km', asks: (n: number) => `${steps(n)}${_}km en tout` },
      haut: { name: 'Vers le haut', line: 'Tous tes étages', unit: (n: number) => plural(n, 'étage', 'étages'), asks: (n: number) => `${steps(n)}${_}étages en tout` },
      but: { name: 'Objectifs', line: 'Les jours où tu atteins ton objectif', unit: (n: number) => plural(n, 'jour', 'jours'), asks: (n: number) => `ton objectif atteint ${n === 1 ? 'un jour' : `${n}${_}jours`}` },
      sem: { name: 'Semaines', line: 'Les semaines réussies', unit: (n: number) => plural(n, 'semaine', 'semaines'), asks: (n: number) => (n === 1 ? 'une semaine réussie' : `${n}${_}semaines réussies`) },
      saison: { name: 'Saisons', line: 'Des jours avec ton objectif, dans la même saison', unit: (n: number) => plural(n, 'jour', 'jours'), asks: (n: number) => `${n}${_}jours avec ton objectif dans la saison` },
      ile: { name: 'Sur l’île', line: 'Les places peintes de ton île', unit: (n: number) => plural(n, 'place', 'places'), asks: (n: number) => (n === 1 ? 'une place peinte' : `${n}${_}places peintes`) },
      bal: { name: 'Marches', line: 'Tes marches gardées', unit: (n: number) => plural(n, 'marche', 'marches'), asks: (n: number) => (n === 1 ? 'une marche gardée' : `${n}${_}marches gardées`) },
      gens: { name: 'Amis', line: 'Ton île montrée et celles que tu visites', unit: (_n: number) => 'image', asks: (_n: number) => 'une image' },
    },
    // Those that a number says badly: short on the page, and in full for a screen reader.
    others: {
      'bal-long': { short: `10${_}km en une fois`, asks: `une marche de 10${_}km` },
      'carte-1': { short: 'Une à envoyer', asks: 'envoyer une image' },
      'carte-2': { short: 'Une à recevoir', asks: 'recevoir une image' },
      retour: { short: 'Après trois jours', asks: 'revenir marcher après trois jours ou plus' },
    } as Record<string, { short: string; asks: string }>,
    names: {
      'jour-5': 'Belle journée', 'jour-10': 'Dix mille', 'jour-20': 'Grande randonnée', 'jour-30': 'Sept lieues',
      'eau-0': 'Le marathon', 'eau-1': 'L’Ardèche', 'eau-2': 'La Seine', 'eau-3': 'La Loire', 'eau-4': 'Le Danube', 'eau-5': 'Le Nil',
      'haut-1': 'La tour Eiffel', 'haut-2': 'Le mont Blanc', 'haut-3': 'L’Everest',
      'but-1': 'Premier objectif', 'but-10': 'Dix objectifs', 'but-50': 'Cinquante objectifs', 'but-150': 'Cent cinquante',
      'sem-1': 'Une semaine réussie', 'sem-4': 'Quatre semaines', 'sem-12': 'Une saison', 'sem-40': 'Une année de marche',
      printemps: 'Au printemps', ete: 'En été', automne: 'En automne', hiver: 'En hiver',
      'ile-1': 'Première couleur', 'ile-5': 'Le hameau', 'ile-10': 'Le village', 'ile-19': 'Toute l’île',
      'bal-1': 'Première marche', 'bal-10': 'Dix marches', 'bal-50': 'Cinquante marches', 'bal-long': 'Dix kilomètres',
      'carte-1': 'Île montrée', 'carte-2': 'Île visitée', retour: 'De retour',
    } as Record<string, string>,
    of: (have: string, need: string) => `${have} sur ${need}`,
    earned: (name: string, when: string, date: boolean) => `${name}, gagné ${date ? `le ${when}` : when}`,
    open: (name: string, asks: string, at: string | null) => `${name}, pas encore. Il faut ${asks}${at ? `. Tu en es à ${at}` : ''}`,
  },

  challenge: {
    title: 'Le défi de la semaine',
    asks: {
      pas: (n) => `${steps(n)}${_}pas dans la semaine`,
      jour: (n) => `Un jour à ${steps(n)}${_}pas`,
      etages: (n) => `Monter ${steps(n)}${_}${plural(n, 'étage', 'étages')}`,
      km: (n) => `${km(n)} dans la semaine`,
      minutes: (n) => `${duration(n)} d’activité en tout`,
      trois: (n) => `Ton objectif, ${n}${_}jours cette semaine`,
      fin: () => 'Ton objectif samedi ou dimanche',
      balade: (n) => `Une marche de ${n}${_}minutes`,
    } as Record<ChallengeKind, (n: number) => string>,
    gentle: {
      pas: 'Marcher un peu plus que d’habitude',
      jour: 'Une longue sortie, un seul jour',
      etages: 'Quelques étages de plus',
      km: 'Un peu plus de chemin',
      minutes: 'Prendre le temps de marcher',
      trois: 'Ton objectif, trois jours cette semaine',
      fin: 'Ton objectif ce week-end',
      balade: 'Partir pour une vraie marche',
    } as Record<ChallengeKind, string>,
    have: (kind: ChallengeKind, n: number) => (kind === 'km' ? km(n) : kind === 'minutes' || kind === 'balade' ? duration(n) : steps(n)),
    of: (have: string, want: string) => `${have} sur ${want}`,
    done: (day: string) => `Réussi ${day}`,
    count: (n: number) => `${n}${_}${plural(n, 'défi réussi', 'défis réussis')}`,
  },

  friends: wordsFriends,

  // The widgets, the lock screen and the card of a walk: the app hands these to them with its numbers (src/rules/widget.ts). Their code
  // puts a number where {n} stands, a time for {t} and the drawing for {name}.
  widget: {
    unit: 'pas',
    of: 'pas sur ',
    today: 'pas aujourd’hui',
    still: `encore {n}${_}pas`,
    ending: 'se termine',
    at: `à${_}{t}`,
    short: `{name}${_}: {n}`,
    unlinked: `Relie ${HEALTH} dans Bream.`,
    nothing: 'Aucun pas à lire pour l’instant.',
  },
};

// How the pieces of the island are called in a sentence. A test keeps this list as long as pieces.js.
const PIECES: Record<string, { the: string; done: string }> = {
  house: { the: 'la maison', done: 'peinte' },
  'maison-2': { the: 'la maison à étage', done: 'peinte' },
  'maison-3': { the: 'la haute maison', done: 'peinte' },
  prairie: { the: 'la prairie', done: 'peinte' },
  grove: { the: 'le bosquet', done: 'peint' },
  puits: { the: 'le puits', done: 'peint' },
  garden: { the: 'le potager', done: 'peint' },
  pond: { the: 'l’étang', done: 'peint' },
  etal: { the: 'l’étal', done: 'peint' },
  verger: { the: 'le verger', done: 'peint' },
  fontaine: { the: 'la fontaine', done: 'peinte' },
  serre: { the: 'la serre', done: 'peinte' },
  chaumiere: { the: 'la chaumière', done: 'peinte' },
  kiosque: { the: 'le kiosque', done: 'peint' },
  botte: { the: 'la botte', done: 'peinte' },
  boulangerie: { the: 'la boulangerie', done: 'peinte' },
  cabane: { the: 'la cabane', done: 'peinte' },
  moulin: { the: 'le moulin', done: 'peint' },
  montgolfiere: { the: 'la montgolfière', done: 'peinte' },
  phare: { the: 'le phare', done: 'peint' },
  observatoire: { the: 'l’observatoire', done: 'peint' },
  // >>> islands: tools/studio/catalogue.mjs writes these lines
  'boulangerie-2': { the: 'la boulangerie aux deux fours', done: 'peinte' },
  'boulangerie-3': { the: 'la boulangerie et son salon de thé', done: 'peinte' },
  'serre-2': { the: 'la serre aux orangers', done: 'peinte' },
  'serre-3': { the: 'le jardin d’hiver', done: 'peint' },
  'phare-2': { the: 'le phare et sa maison', done: 'peint' },
  'phare-3': { the: 'le grand phare', done: 'peint' },
  'botte-2': { the: 'la botte et son atelier', done: 'peinte' },
  'botte-3': { the: 'la paire de bottes', done: 'peinte' },
  'observatoire-2': { the: 'l’observatoire aux deux coupoles', done: 'peint' },
  'observatoire-3': { the: 'le grand observatoire', done: 'peint' },
  the: { the: 'la maison de thé', done: 'peinte' },
  'the-2': { the: 'la maison de thé à étage', done: 'peinte' },
  'the-3': { the: 'la grande maison de thé', done: 'peinte' },
  pont: { the: 'le pont rouge', done: 'peint' },
  lanternes: { the: 'l’atelier des lanternes', done: 'peint' },
  bain: { the: 'le bain chaud', done: 'peint' },
  sable: { the: 'le jardin de sable', done: 'peint' },
  carpes: { the: 'le mât aux carpes', done: 'peint' },
  limonade: { the: 'le comptoir à limonade', done: 'peint' },
  'limonade-2': { the: 'la maison de la limonade', done: 'peinte' },
  'limonade-3': { the: 'le grand saloon à limonade', done: 'peint' },
  gare: { the: 'la petite gare', done: 'peinte' },
  couleurs: { the: 'la mine de couleurs', done: 'peinte' },
  forge: { the: 'la forge', done: 'peinte' },
  roulotte: { the: 'la roulotte', done: 'peinte' },
  cactus: { the: 'le jardin de cactus', done: 'peint' },
  chocolat: { the: 'le chalet au chocolat', done: 'peint' },
  'chocolat-2': { the: 'la chocolaterie', done: 'peinte' },
  'chocolat-3': { the: 'la grande chocolaterie', done: 'peinte' },
  patinoire: { the: 'la patinoire', done: 'peinte' },
  tricot: { the: 'la maison en tricot', done: 'peinte' },
  igloo: { the: 'l’igloo aux livres', done: 'peint' },
  poste: { the: 'la poste des neiges', done: 'peinte' },
  sapin: { the: 'le grand sapin', done: 'peint' },
  navire: { the: 'le navire échoué', done: 'peint' },
  'navire-2': { the: 'le navire habité', done: 'peint' },
  'navire-3': { the: 'le grand navire', done: 'peint' },
  coiffeur: { the: 'le coquillage du coiffeur', done: 'peint' },
  filets: { the: 'la cabane aux filets', done: 'peinte' },
  glacier: { the: 'la cabine du glacier', done: 'peinte' },
  manege: { the: 'le manège aux hippocampes', done: 'peint' },
  ancre: { the: 'l’ancre fleurie', done: 'peinte' },
  verrerie: { the: 'l’atelier du verrier', done: 'peint' },
  'verrerie-2': { the: 'la verrerie', done: 'peinte' },
  'verrerie-3': { the: 'la tour de verre', done: 'peinte' },
  fournee: { the: 'le four du volcan', done: 'peint' },
  geyser: { the: 'la fontaine geyser', done: 'peinte' },
  cloche: { the: 'la cloche du réveil', done: 'peinte' },
  cristaux: { the: 'le jardin de cristaux', done: 'peint' },
  artifice: { the: 'l’atelier des feux d’artifice', done: 'peint' },
  etoiles: { the: 'l’atelier des étoiles', done: 'peint' },
  'etoiles-2': { the: 'la maison des étoiles', done: 'peinte' },
  'etoiles-3': { the: 'la tour aux étoiles', done: 'peinte' },
  planetaire: { the: 'le planétaire', done: 'peint' },
  lueurs: { the: 'le jardin des lueurs', done: 'peint' },
  reves: { the: 'l’épicerie des rêves', done: 'peinte' },
  lit: { the: 'le grand lit', done: 'peint' },
  theatre: { the: 'le théâtre d’ombres', done: 'peint' },
  // <<< islands
};
export const piece = (id: string) => PIECES[id] ?? { the: 'le dessin', done: 'peint' };
