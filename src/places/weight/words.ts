// The French words of the weight; src/words.ts takes them in.
import { Platform } from 'react-native';

import { steps } from '../../numbers';

const _ = '\u00a0';
const ANDROID = Platform.OS === 'android';
const HEALTH = ANDROID ? 'Santé Connect' : 'Apple Santé';
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

const month = (day: string) => MONTHS[Number(day.slice(5, 7)) - 1];
/** « 5 déc. », with its year when that is not this one. */
const date = (day: string, today: string) => `${Number(day.slice(8)) === 1 ? '1er' : Number(day.slice(8))}${_}${month(day)}${day.slice(0, 4) === today.slice(0, 4) ? '' : ` ${day.slice(0, 4)}`}`;

/** « 78,6 » */
const tenth = (n: number) => n.toFixed(1).replace('.', ',');
const kg = (n: number) => `${tenth(n)}${_}kg`;
// A change says which way it went, in the same colour both ways: no way is the good one here.
const signed = (n: number) => {
  const round = Math.round(n * 10) / 10;
  return round === 0 ? tenth(0) : `${round < 0 ? '−' : '+'}${_}${tenth(Math.abs(round))}`;
};

export const wordsWeight = {
  tenth,
  kg,
  // An aim lies on a half kilo: « 75 kg », « 74,5 kg ».
  aimed: (n: number) => `${tenth(n).replace(',0', '')}${_}kg`,
  change: (n: number) => `${signed(n)}${_}kg`,
  unit: 'kg',
  centimetres: (n: number) => `${n}${_}cm`,
  month,
  onDay: (day: string, today: string) => `Le ${date(day, today)}`,
  moves: { down: 'Descend', flat: 'Reste stable', up: 'Monte' },
  begins: 'Elle commence ici',

  row: 'Suivi du poids',
  on: 'Activé',

  invite: {
    head: 'Suivre ton poids, calmement',
    curve: 'Une courbe lisse les hauts et les bas de la balance. Ce n’est pas un verdict.',
    stays: ANDROID ? 'Tes pesées restent sur ce téléphone.' : `Tes pesées restent sur ce téléphone et dans ${HEALTH}.`,
    hide: 'Tu peux masquer les chiffres à tout moment.',
    follow: 'Suivre mon poids',
  },

  start: {
    title: 'Avant de commencer',
    born: 'Année de naissance',
    cm: 'Taille en centimètres',
    grown: `As-tu déjà 18 ans${_}?`,
    risk: `Es-tu enceinte, ou as-tu, aujourd’hui ou ces dernières années, un trouble du comportement alimentaire${_}?`,
    yes: 'Oui',
    no: 'Non',
    why: 'Ta taille sert à ne jamais proposer un poids trop bas. Ta réponse à la question n’est pas gardée.',
    next: 'Continuer',
    ok: 'D’accord',
    off: 'Le suivi reste désactivé',
    young: 'Le suivi du poids est réservé aux adultes. Tes marches, elles, comptent comme avant.',
    care: 'Dans ce cas, mieux vaut suivre ton poids avec un professionnel de santé. Tes marches comptent tout autant.',
  },

  panel: {
    stretch: 'Sur combien de temps',
    stretches: { month: 'Mois', quarter: '3 mois', year: 'Année' },
    // Under the change: the stretch it is of, or its first weighing when that is later.
    within: { month: 'en un mois', quarter: 'en 3 mois', year: 'en un an' },
    since: (day: string, today: string) => `depuis le ${date(day, today)}`,
    trend: 'Ta tendance',
    legend: { dot: 'une pesée', line: 'ta tendance' },
    curve: (stretch: string, says: string) => `Courbe de ta tendance, ${stretch.toLowerCase()}${says && `, ${says}`}`,
    between: (from: number, to: number) => `de ${tenth(from)} à ${kg(to)}`,
    empty: 'Pas de pesée sur cette période.',
    sentence: 'Le poids varie d’un jour à l’autre. La courbe montre ce qui change vraiment.',
    add: 'Ajouter une pesée',
    first: 'Ta première pesée',
    firstWhy: 'Ta courbe commencera là.',
    all: 'Tout voir',
    list: 'Tes pesées',
    error: { head: `${HEALTH} ne répond pas`, text: 'Tes pesées y sont toujours.', action: 'Réessayer' },
  },

  aim: {
    title: 'Le poids que tu vises',
    since: 'Depuis',
    left: 'Encore',
    pace: `La Haute Autorité de santé conseille 1 à 2${_}kg par mois au plus. Rien ne${_}presse.`,
    calm: 'Rien ne presse.',
    enough: `5${_}% de moins fait déjà du bien.`,
    ask: `Un doute, un traitement${_}? Demande à ton médecin.`,
    offer: 'Seulement si tu en as envie.',
    choose: 'Viser un poids',
    set: 'Viser ce poids',
    drop: 'Ne plus viser de poids',
    change: 'Changer',
    less: 'Un poids plus bas',
    more: 'Un poids plus haut',
    low: 'Ton poids est déjà bas pour ta taille.',
    doctor: 'Avant de viser plus bas, parles-en à un médecin.',
    reached: 'Tu y es.',
    next: 'Viser un peu plus bas',
    stay: 'Garder ce poids',
    weeks: (low: number, high: number) => `Au rythme de ces dernières semaines${_}: entre ${low} et ${high}${_}semaines.`,
  },

  walks: {
    head: 'Tes marches aident.',
    energy: (kcal: number, counted: boolean) => `Environ ${steps(kcal)}${_}kcal dépensées en ${counted ? 'bougeant' : 'marchant'} ce mois-ci.`,
    plain: 'Marcher dépense de l’énergie.',
    food: 'L’alimentation compte aussi.',
  },

  add: {
    title: 'Ta pesée',
    field: 'Ton poids en kilos',
    less: 'Un peu moins',
    more: 'Un peu plus',
    save: 'Enregistrer',
    range: `Entre 30 et 300${_}kg.`,
    far: `C’est loin de ta tendance. Cette pesée est juste${_}?`,
    yes: 'Oui, enregistrer',
    fix: 'Corriger',
  },

  remove: {
    ask: `Retirer cette pesée${_}?`,
    keep: 'La garder',
    yes: 'La retirer',
    other: `Bream ne peut retirer que les pesées notées ici. Celle-ci se retire dans ${ANDROID ? `l’appli qui l’a notée, ou dans ${HEALTH}` : `l’app Santé, sous «${_}Poids${_}»`}.`,
    open: `Ouvrir ${ANDROID ? HEALTH : 'Santé'}`,
    ok: 'D’accord',
  },

  page: {
    hide: 'Masquer les chiffres',
    hideWhy: 'Une courbe et des mots, sans kilos',
    gentle: `Déjà masqués par «${_}Sans les nombres${_}»`,
    cm: 'Taille',
    born: 'Année de naissance',
    aim: 'Le poids que tu vises',
    noAim: 'Aucun',
    save: 'Enregistrer',
    stop: 'Arrêter le suivi',
    stopAsk: `Arrêter le suivi${_}?`,
    staysInHealth: `Tes pesées restent dans ${HEALTH}.`,
    staysHere: 'Tes pesées restent sur ce téléphone.',
    stopYes: 'Oui, arrêter',
    carryOn: 'Continuer à suivre',
  },

  card: {
    title: 'Poids · tendance',
    month: (change: number) => `${signed(change)}${_}kg en un mois`,
    steady: 'stable depuis un mois',
  },

  offer: {
    head: 'Suivre ton poids, si tu veux',
    text: 'Une courbe calme, sans verdict.',
    go: 'Suivre mon poids',
    away: 'Ne plus proposer',
  },
};
