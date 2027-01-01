// The islands of the archipelago, in the order in which they open. The list only ever grows, at its end: a postcard tells an island by its line
// here (src/rules/card.ts). Each has its pictures in assets/<id>/: one there stands in for the one of the same name on that island, all others are
// those of the first. Which are there is written in assets/isles.js, by `node tools/studio/isles.mjs`.
// name: on its paper. opens: so many drawings of one's own have to be painted, on all islands together. starts: what stands there, painted, when one
// comes for the first time: [id, x, y], in one part. hand: its cards, by the ids of pieces.js; without it, all those that belong to no island. A
// drawing for one island alone has isle: '<id>' in pieces.js, and is in the hand of that island by itself, after these.
window.ISLES = [
  { id: 'home', name: 'Ton île', opens: 0, starts: [['grove', 0, 0], ['garden', 0, 1], ['pond', 1, 1]] },
  { id: 'japon', name: 'L’île japonaise', opens: 6, starts: [['grove', 0, 0], ['prairie', 1, 0], ['pond', 1, 1]],
    hand: ['house', 'prairie', 'grove', 'puits', 'garden', 'pond', 'verger', 'fontaine', 'kiosque', 'cabane'] },
  { id: 'ouest', name: 'Le Far West', opens: 12, starts: [['grove', 0, 0], ['puits', 0, 1], ['prairie', 1, 1]],
    hand: ['house', 'prairie', 'grove', 'puits', 'garden', 'etal', 'botte', 'boulangerie', 'moulin', 'montgolfiere'] },
  { id: 'hiver', name: 'L’île d’hiver', opens: 18, starts: [['grove', 0, 0], ['prairie', 0, 1], ['pond', 1, 1]],
    hand: ['house', 'prairie', 'grove', 'puits', 'pond', 'serre', 'chaumiere', 'kiosque', 'cabane', 'observatoire'] },
  { id: 'maree', name: 'La Marée Haute', opens: 24, starts: [['grove', 0, 0], ['ancre', 1, 0], ['pond', 1, 1]],
    hand: ['house', 'grove', 'pond'] },
  { id: 'braise', name: 'La Belle Braise', opens: 30, starts: [['grove', 0, 0], ['geyser', 0, 1], ['pond', 1, 1]],
    hand: ['house', 'grove', 'pond'] },
  { id: 'minuit', name: 'L’île de Minuit', opens: 36, starts: [['grove', 0, 0], ['lit', 1, 0], ['pond', 1, 1]],
    hand: ['house', 'grove', 'pond'] },
];
// The cards of an island, as pieces.js has them: a house that is made larger is no card.
window.HAND = (isle) => {
  const { hand } = window.ISLES.find(({ id }) => id === isle) ?? window.ISLES[0];
  return window.PIECES.filter((piece) => !piece.on && (piece.isle ? piece.isle === isle : !hand || hand.includes(piece.id)));
};
