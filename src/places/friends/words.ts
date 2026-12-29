// The words of « Amis », and those on the picture one sends.
import { dayName, plural, steps } from '../../numbers';

const _ = '\u00a0';

// « L’île de Camille », « L’île d’Anna »; without a name it is a friend’s.
const island = (name: string) => (name ? `L’île ${/^[aàâeéèêëiîïoôuûœh]/i.test(name) ? 'd’' : 'de '}${name}` : 'Une île amie');

export const wordsFriends = {
  island,
  show: 'Montrer mon île',
  yours: 'Ton île',
  open: 'Ouvrir l’image d’un ami',
  islands: 'Îles d’amis',
  visit: 'Visiter l’île d’un ami',
  how: [
    `Ton ami touche «${_}Montrer mon île${_}» dans son Bream et t’envoie l’image.`,
    'Tu enregistres cette image sur ton téléphone.',
    'Tu l’ouvres ici, et tu te promènes sur son île.',
  ],
  go: 'Visiter',
  theirs: (title: string, came: string) => `${title}, ${came.toLowerCase()}`,

  // Before sending.
  sendTitle: 'Ton île en image',
  withSteps: 'Avec mes pas',
  send: 'Envoyer',
  sending: 'Un instant…',
  notSent: 'L’image n’est pas partie. Réessaie dans un instant.',
  hold: 'Pour la garder, laisse le doigt sur l’image, puis enregistre-la.',
  notYet: 'Ton île n’a pas encore son image. Va la voir un instant, puis reviens.',

  // On the picture.
  myIsland: 'Voici mon île',
  brand: 'Bream',
  invite: ['Ouvre cette image dans Bream', 'pour t’y promener'],
  count: (n: number) => steps(n),
  steps: { today: 'pas aujourd’hui', week: 'pas cette semaine' },
  painted: (n: number) => plural(n, 'dessin peint', 'dessins peints'),

  // Opening a picture.
  looking: 'Lecture de l’image…',
  noCard: 'Aucune île dans cette image. Choisis celle que ton ami t’a envoyée, en entier.',
  unreadable: 'Cette image ne s’ouvre pas. Choisis-en une autre.',
  newer: 'Cette île vient d’un Bream plus récent. Mets l’application à jour pour t’y promener.',
  own: 'C’est ta propre île. Envoie cette image à un ami pour qu’il s’y promène.',
  another: 'Choisir une autre image',
  ok: 'D’accord',

  // A friend's island.
  came: (day: string, today: string) => {
    const when = dayName(day, today);
    return `Reçue ${/^\d/.test(when) ? 'le ' : ''}${when}`;
  },
  walk: 'Me promener sur son île',
  bare: 'Il n’y a encore rien sur cette île.',
  remove: 'Enlever',
  removeAsk: `Enlever cette île${_}?`,
  removeWhy: 'Son image suffit pour la retrouver.',
  keep: 'La garder',
  removeYes: 'Oui, l’enlever',
};
