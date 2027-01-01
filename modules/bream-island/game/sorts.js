// The cards by what they are, in the order of the hand, and from when on each can be placed. A new drawing of pieces.js gets its place here, in one
// of the sorts (or in one of its own) and, if it is not there from the beginning, in one of the groups: tests/sorts.test.cjs asks for it.
// cards: ids of pieces.js; each island shows those it has. after: so many drawings of one's own have to be painted, on all islands together, and the
// whole group opens. What is in no group is open from the beginning. A house that is made larger is never closed.
window.SORTS = [
  { name: 'Rien qu’ici', cards: ['the', 'pont', 'lanternes', 'bain', 'sable', 'carpes', 'limonade', 'gare', 'couleurs', 'forge', 'roulotte', 'cactus', 'chocolat', 'patinoire', 'tricot', 'igloo', 'poste', 'sapin', 'navire', 'coiffeur', 'filets', 'glacier', 'manege', 'ancre', 'verrerie', 'fournee', 'geyser', 'cloche', 'cristaux', 'artifice', 'etoiles', 'planetaire', 'lueurs', 'reves', 'lit', 'theatre'] },
  { name: 'Maisons', cards: ['house', 'chaumiere', 'botte', 'cabane'] },
  { name: 'Parcs', cards: ['prairie', 'grove', 'pond', 'fontaine', 'kiosque'] },
  { name: 'Jardin', cards: ['puits', 'garden', 'verger', 'serre'] },
  { name: 'Village', cards: ['etal', 'boulangerie', 'moulin'] },
  { name: 'Merveilles', cards: ['montgolfiere', 'phare', 'observatoire'] },
];
window.GROUPS = [
  { after: 3, cards: ['fontaine', 'serre', 'chaumiere', 'kiosque'] },
  { after: 7, cards: ['botte', 'boulangerie', 'cabane', 'moulin'] },
  { after: 10, cards: ['bain', 'pont'] },
  { after: 11, cards: ['montgolfiere', 'phare', 'observatoire'] },
  { after: 16, cards: ['gare', 'roulotte'] },
  { after: 22, cards: ['igloo', 'patinoire'] },
  { after: 28, cards: ['manege', 'coiffeur'] },
  { after: 34, cards: ['artifice', 'cloche'] },
  { after: 40, cards: ['reves', 'planetaire'] },
];
window.sortOf = (id) => { const i = window.SORTS.findIndex(({ cards }) => cards.includes(id)); return i < 0 ? window.SORTS.length - 1 : i; };
window.opensAfter = (id) => window.GROUPS.find(({ cards }) => cards.includes(id))?.after ?? 0;
