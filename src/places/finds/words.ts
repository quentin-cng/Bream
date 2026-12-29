import { fullDay } from '../../numbers';

const _ = '\u00a0';

/** What each find is called, inside a sentence, and one thing to know or to dream about it. By the ids of src/rules/finds.ts. */
export const FIND_WORDS: Record<string, { name: string; says: string }> = {
  // Winter
  'pomme-pin': { name: 'une pomme de pin', says: 'Elle se ferme quand il pleut, et s’ouvre quand il fait sec.' },
  'plume-geai': { name: 'une plume de geai', says: 'Il n’y a pas de bleu dedans : c’est la lumière qui joue.' },
  bille: { name: 'une bille', says: 'Perdue à la récré, il y a longtemps.' },
  'galet-perce': { name: 'un galet percé', says: 'On dit qu’il porte bonheur à qui regarde au travers.' },
  gui: { name: 'une branche de gui', says: 'Il pousse dans les arbres, sans jamais toucher terre.' },
  cle: { name: 'une vieille clé', says: 'Elle n’ouvre plus rien. Ou alors un très vieux secret.' },
  eglantine: { name: 'un fruit d’églantier', says: 'Les oiseaux en mangent quand il fait froid.' },
  'feuille-givree': { name: 'une feuille givrée', says: 'Le givre dessine mieux que personne.' },
  bouton: { name: 'un bouton', says: 'Il manque sûrement à un manteau.' },
  lichen: { name: 'un lichen', says: 'Moitié algue, moitié champignon : une belle équipe.' },
  pompon: { name: 'un pompon', says: 'Tombé d’un bonnet qui marchait trop vite.' },
  'patte-renard': { name: 'une empreinte de renard', says: 'Il est passé par ici, juste avant toi.' },
  chaton: { name: 'un chaton de saule', says: 'Tout doux. Il arrive avant les feuilles.' },
  // Spring
  paquerette: { name: 'une pâquerette', says: 'Elle se ferme le soir et se rouvre le matin.' },
  violette: { name: 'une violette', says: 'Son parfum disparaît, puis revient. C’est le nez qui se repose.' },
  'plume-pie': { name: 'une plume de pie', says: 'Noire de loin, bleue et verte de près.' },
  escargot: { name: 'une coquille d’escargot', says: 'Presque toutes tournent du même côté.' },
  'ruban-bleu': { name: 'un ruban bleu', says: 'Le vent l’avait accroché à une branche.' },
  cerisier: { name: 'une fleur de cerisier', says: 'Elle ne dure que quelques jours. Tu es là au bon moment.' },
  trefle: { name: 'un trèfle à quatre feuilles', says: 'Il y en a un seul pour des milliers de trèfles.' },
  pissenlit: { name: 'un pissenlit', says: 'Souffle : chaque graine part avec son parachute.' },
  muguet: { name: 'un brin de muguet', says: 'On l’offre le 1er mai. On le respire, on ne le mange pas.' },
  'de-coudre': { name: 'un dé à coudre', says: 'Un chapeau parfait pour une souris.' },
  bourgeon: { name: 'un bourgeon', says: 'Toute une branche, pliée très serré.' },
  'caillou-blanc': { name: 'un caillou blanc', says: 'Comme ceux du Petit Poucet.' },
  myosotis: { name: 'un myosotis', says: 'En anglais, il s’appelle « ne m’oublie pas ».' },
  // Summer
  coque: { name: 'une coque', says: 'Elle vivait cachée dans le sable.' },
  fraise: { name: 'une fraise des bois', says: 'Toute petite, et plus parfumée que les grandes.' },
  coquelicot: { name: 'un coquelicot', says: 'Quand il s’ouvre, ses pétales sont encore froissés.' },
  patelle: { name: 'une patelle', says: 'Elle revient toujours à sa place, sur son rocher.' },
  'verre-poli': { name: 'un verre poli', says: 'Un bout de bouteille, adouci par des années de vagues.' },
  'mue-cigale': { name: 'une mue de cigale', says: 'Elle a laissé sa vieille peau, et elle s’est envolée.' },
  lavande: { name: 'un brin de lavande', says: 'Frotte-le entre tes doigts, et respire.' },
  'plume-colvert': { name: 'une plume de colvert', says: 'L’été, le canard change de plumes. Il t’en laisse une.' },
  'saint-jacques': { name: 'une coquille Saint-Jacques', says: 'Les marcheurs la portent jusqu’à Compostelle.' },
  epi: { name: 'un épi de blé', says: 'De quoi semer encore, l’année prochaine.' },
  'galet-coeur': { name: 'un galet en cœur', says: 'La mer a mis très longtemps à le dessiner.' },
  grelot: { name: 'un grelot', says: 'Un petit bruit à chaque pas.' },
  mure: { name: 'une mûre', says: 'Les plus noires sont les plus sucrées.' },
  // Autumn
  gland: { name: 'un gland', says: 'Le geai en cache, et en oublie. Ça fait des chênes.' },
  marron: { name: 'un marron', says: 'Celui-ci ne se mange pas, mais il brille dans la poche.' },
  erable: { name: 'une feuille d’érable', says: 'Le vert s’en va, et les autres couleurs se montrent.' },
  samare: { name: 'une samare', says: 'Lance-la : elle tombe en tournant, comme une hélice.' },
  noisette: { name: 'une noisette', says: 'Un petit trou rond ? Quelqu’un est passé avant toi.' },
  'plume-faisan': { name: 'une plume de faisan', says: 'Longue et rayée : elle vient de sa queue.' },
  noix: { name: 'une noix', says: 'Coupée en deux, elle fait un petit bateau.' },
  faine: { name: 'une faîne', says: 'Le fruit du hêtre. Compte ses côtés : il y en a trois.' },
  ginkgo: { name: 'une feuille de ginkgo', says: 'Ses ancêtres ont connu les dinosaures.' },
  prunelle: { name: 'une prunelle', says: 'Très âpre, jusqu’aux premières gelées.' },
  'pince-linge': { name: 'une pince à linge', says: 'Elle a lâché un jour de grand vent.' },
  silex: { name: 'un silex', says: 'Il y a très longtemps, on en faisait des outils.' },
  ecorce: { name: 'un bout d’écorce', says: 'Chaque arbre a la sienne. On le reconnaît au toucher.' },
};

export const wordsFinds = {
  title: 'Tes trouvailles',
  count: (n: number, of: number) => `${n} sur ${of}`,
  seasons: { hiver: 'L’hiver', printemps: 'Le printemps', ete: 'L’été', automne: 'L’automne' },
  how: 'Chaque défi de la semaine réussi, c’est une trouvaille en chemin.',
  none: 'Rien encore. Réussis le défi de la semaine, et tu trouveras quelque chose en chemin.',
  hidden: 'Pas encore trouvé',
  hiddenOf: (n: number) => `Encore ${n} à trouver`,
  on: (day: string, today: string) => {
    if (day === today) return 'Trouvé aujourd’hui';
    const full = fullDay(day);
    return `Trouvé le ${day.slice(0, 4) === today.slice(0, 4) ? full.slice(0, -5) : full}`;
  },
  brought: (name: string) => `Trouvé en chemin${_}: ${name}`,
  promise: 'Au bout, une trouvaille.',
  close: 'Fermer',
};
