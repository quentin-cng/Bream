// The words of Profil and of the pages it opens.
import { Platform } from 'react-native';

import type { IconName } from '../../look/Sign';
import { plural, steps } from '../../numbers';

const _ = '\u00a0';
const ANDROID = Platform.OS === 'android';

// Said in the help and at the end of « Pourquoi marcher ».
const CARE = `Bream n’est pas un dispositif médical et ne remplace pas un avis médical. Maladie du cœur, grossesse, douleur ou essoufflement inhabituel${_}: parles-en à ton médecin avant d’en faire plus.`;

export const wordsProfile = (health: string) => ({
  name: 'Ton prénom',
  rename: 'Modifier ton prénom',
  since: (month: string, year: string) => `Avec Bream depuis ${month}${_}${year}`,
  series: (n: number) => plural(n, 'jour de série', 'jours de série'),
  // Under the steps of all time. `unit`: « millions », when the number above is in them.
  total: (unit: string, month: string, year: string) => `${unit ? 'de pas' : 'pas'} depuis ${month}${_}${year}`,
  walks: (n: number) => plural(n, 'marche', 'marches'),
  walk: 'Ma marche',
  goal: 'Objectif',
  noGoal: 'À choisir',
  aDay: (n: number) => `${steps(n)}${_}pas`,
  reminders: 'Rappels',
  rest: 'Jours de repos',
  restWhy: 'Par semaine, sans couper ta série',
  less: 'Un jour de moins',
  more: 'Un jour de plus',
  gentle: 'Sans les nombres',
  gentleWhy: 'Ni pas, ni calories, ni kilos',
  sounds: 'Les sons',
  small: 'Les petits sons',
  smallWhy: 'Peinture, habitants, trouvailles',
  air: 'L’ambiance de l’île',
  airWhy: 'Oiseaux le jour, grillons la nuit',
  boots: 'Les pas de l’île',
  bootsWhy: 'Quand elle marche avec toi',
  settings: 'Réglages',
  reads: 'Bream lit ta marche. Il n’envoie rien sans toi.',
  missing: 'Un accès n’a jamais été demandé',
  allow: 'Autoriser',
  noHealth: 'Pas sur cet appareil',
  link: 'Relier',
  linked: 'Relié',
  open: 'Ouvrir',
  busy: 'Un instant…',
  help: 'Comment ça marche',
  why: 'Pourquoi marcher',
  privacy: 'Confidentialité',
  erase: 'Tout effacer',
  version: 'Bream, version 0.3', // tests/version.test.cjs: every place that tells it says the same
  eraseAsk: `Tout effacer${_}?`,
  eraseWhat: `Ton île, ton prénom, ton objectif, ton plan, tes marches, tes succès, les îles d’amis et le suivi de ton poids disparaissent pour toujours. Ce qui est dans ${health} y reste${_}: Bream le relira.`,
  keep: 'Garder mon île',
  tryout: 'Pour essayer, sur cette version seulement',
  finger: 'Marcher au doigt',
  fingerWhy: 'Un bouton sur l’île donne des pas',
  isles: 'Tout est ouvert',
  islesWhy: 'Toutes les îles et tous les dessins',
  big: 'Une grande île déjà peinte',
  again: 'Revoir le début',
  pages: {
    help: [
      ['footprints', 'Tes pas', 'Bream lit les pas que ton téléphone et ta montre ont comptés. Chaque pas compte une seule fois.'],
      ['house', 'Ton île', `Pose un dessin sur l’île et marche. Le nombre sous un dessin, ce sont les pas qu’il lui faut. Tes pas le peignent, un par un. Ceux qui restent vont en réserve pour le suivant${_}: rien ne se perd.`],
      ['arrow-down', 'Ranger un dessin', 'Garde le doigt appuyé sur un dessin pour le déplacer. Pose-le sur les cartes pour le ranger : reprends sa carte quand tu veux, il garde tous ses pas.'],
      ['hand-waving', 'Les habitants', 'Chaque dessin peint amène quelqu’un. Touche un dessin ou un habitant pour le voir de près. Parfois, un habitant a un mot pour toi.'],
      ['sparkle', 'Tes trouvailles', 'Chaque semaine, un petit défi t’attend sur l’accueil. Réussi, il te fait trouver quelque chose en chemin.'],
      ['person-simple-walk', 'Partir en balade', 'Lance une marche pour voir ton dessin se peindre en direct. Sans elle, tous les pas de ta journée comptent aussi.'],
      ['target', 'Ton objectif', 'Bream le propose d’après ta marche. Tu le changes quand tu veux.'],
      ['fire', 'Ta série', 'Les jours où tu atteins ton objectif. Tes jours de repos ne la coupent pas.'],
      ['sneaker-move', 'Marche rapide', `Un bon pas, où tu peux encore parler${_}: 100${_}pas par minute ou plus. Les minutes ${ANDROID ? 'que ' : 'qu’'}${health} compte comme de l’exercice en sont aussi. L’OMS en conseille au moins 150 par semaine.`],
      ['lightning', 'Tes calories', `Ce que tu brûles en bougeant, en plus du repos, tel ${ANDROID ? 'que ' : 'qu’'}${health} le compte. Pour une marche, une estimation${_}: ta distance, ta durée et ton poids si tu le suis, sinon 70${_}kg. Prends-la comme un ordre de grandeur.`],
      ['clock', `Il manque des pas${_}?`, 'Ta montre envoie parfois les siens avec du retard. Ils arrivent dès qu’elle est près du téléphone.'],
      ['heart', 'Ta santé', CARE],
    ] as [IconName, string, string][],
    // Each part says no more than its studies, which are named under it: journal, year and number in PubMed
    // (docs/design/2026-12-26-app/study/). « On l’observe » where nobody was made to walk.
    why: {
      care: CARE,
      parts: [
        ['footprints', 'Des pas chaque jour', `Ceux qui font environ 7${_}000 pas par jour sont en meilleure santé que ceux qui en font 2${_}000${_}: moins de maladies du cœur, moins de décès. On l’observe, sans pouvoir dire que les pas suffisent.`,
          [['The Lancet Public Health, 2025', 40713949]]],
        ['timer', '150 minutes par semaine', 'L’Organisation mondiale de la santé conseille au moins 150 minutes par semaine, à un rythme où tu peux encore parler. Moins vaut déjà mieux que rien.',
          [['British Journal of Sports Medicine, 2020', 33239350]]],
        ['heartbeat', 'La tension', 'Marcher régulièrement fait baisser un peu la tension. Les essais portaient sur des personnes peu actives.',
          [['Preventive Medicine, 2015', 25579505]]],
        ['sun', 'Le moral', 'Les gens qui marchent plus ont souvent meilleur moral. On l’observe, sans savoir si la marche en est la cause.',
          [['JAMA Network Open, 2024', 39680407]]],
        ['clock', 'Après le repas', 'Dans de petits essais, marcher peu après un repas a limité la montée du sucre dans le sang.',
          [['Sports Medicine, 2023', 36715875]]],
        ['scales', 'Le poids', 'Marcher seul fait perdre peu, un peu plus d’un kilo dans les études. Quand on change aussi ce qu’on mange, faire plus de pas semble aider à ne pas reprendre.',
          [['Annals of Family Medicine, 2008', 18195317], ['International Journal of Environmental Research and Public Health, 2026', 42074460]]],
      ] as [IconName, string, string, [name: string, pmid: number][]][],
    },
    privacy: [
      ['Ce que Bream lit', `Dans ${health}${_}: tes pas, ta distance, tes étages, tes minutes d’exercice et ton énergie dépensée, aussi ceux d’avant Bream. Ton poids, seulement si tu le suis${_}: pour ta courbe et pour estimer tes calories.`],
      ['Ce que Bream y ajoute', `Le poids que tu saisis et tes marches d’une minute ou plus${_}: heure, durée${ANDROID ? '' : ', distance'}. Rien d’autre.`],
      ['Pendant une marche', 'Le capteur de mouvement compte tes pas. Ta position ne sert que si tu veux le dessin de ton chemin.'],
      ['Ce qui quitte ton téléphone', 'Rien sans toi. Bream n’a ni compte, ni serveur, ni publicité, ni traceur. Ce que tu exportes ou envoies va là où tu l’envoies, et nulle part ailleurs.'],
      ['Ce que Bream garde', `Ton île, tes réglages et tes réponses du début, ton prénom, ton objectif, ton plan, tes marches et leur chemin, tes succès, les îles d’amis et, si tu suis ton poids, tes pesées, ta taille et ton année de naissance. Et une copie de ce qu’il lit dans ${health}, pour s’ouvrir plus vite. Tout est sur ce téléphone.`],
      ['Dans ta sauvegarde', `${ANDROID ? 'Si la sauvegarde Google est activée, elle' : 'La sauvegarde de ton iPhone'} prend tout cela, sauf tes marches, tes pesées, ta taille, ton année de naissance et la copie ${ANDROID ? 'de ' : 'd’'}${health}.`],
      ['Effacer', `«${_}Tout effacer${_}» enlève ce que tu as fait dans Bream. Ce qui est dans ${health} y reste, et Bream peut le relire.`],
      ['Retirer l’accès', ANDROID ? 'Dans Santé Connect, ouvre Autorisations des applications, puis Bream.' : 'Dans l’app Santé, touche ta photo, puis Apps, puis Bream.'],
    ] as [string, string][],
  },
});

export const wordsReminders = {
  name: 'Rappel du jour',
  on: 'Un message par jour, à l’heure choisie',
  off: 'Aucun message',
  when: 'À quelle heure',
  at: 'Heure du rappel',
  earlier: 'Plus tôt',
  later: 'Plus tard',
  looks: 'Ce que tu recevras',
  now: 'Bream',
  week: 'Si tu n’ouvres pas Bream pendant une semaine, les messages s’arrêtent d’eux-mêmes.',
  refused: 'Ton téléphone refuse les messages de Bream.',
  allow: `Pour les autoriser, ouvre les réglages, puis Notifications.`,
  settings: 'Ouvrir les réglages',
};
