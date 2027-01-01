// The pieces, one per line, in the order of the cards. A new one is added here, then `node tools/studio/make-assets.mjs`.
// art: the name in ../art/cut-<art>.webp. steps: what it takes to paint. on: it is no card, it goes over a painted piece of that id.
// Positions are shares of the square picture: chimney where the smoke starts, door its middle, way where the path reaches it. Lights are shapes,
// corners or middle and reach of a round one. windows: their glass lights up in the evening, not the bars; panes: the same for a lot of glass,
// half as bright; lamps shine in the colours they are painted in (lanterns, fires, windows painted lit); cloth: the same, half as bright. who: who moves in when it is painted, [name, where the feet stand (two
// shares), true to look right, and the same for where it goes when a house hides that place]. sails: a mill's sails, which turn in the plane of its wall: the middle of the hub, how large they are, and how they
// stand in the painting; art/cut-<art>.webp is the mill without them, art/sails.webp the sails seen flat from the front.
// assets/manifest.js adds what is measured in the painting, in shares of the square too. One of them is cut, [x, y, width, height]: most of the
// square is empty, and the pictures of a piece, all alike, hold only this part of it. Without a cut they hold the whole square.
window.PIECES = [
  { id: 'house', art: 'house', steps: 3000, chimney: [0.482, 0.146], windows: [[0.35, 0.455, 0.37, 0.457, 0.392, 0.468, 0.392, 0.516, 0.35, 0.51]], door: [0.616, 0.52], way: [0.705, 0.632], who: [['leonie', 0.745, 0.6]] },
  { id: 'maison-2', art: 'maison-2', steps: 4500, on: 'house', chimney: [0.481, 0.148], windows: [[0.35, 0.462, 0.391, 0.477, 0.391, 0.516, 0.35, 0.503], [0.37, 0.36, 0.398, 0.369, 0.398, 0.397, 0.37, 0.39]], lamps: [[0.5315, 0.5245, 0.543, 0.5268, 0.5555, 0.5235, 0.553, 0.5405, 0.543, 0.5425, 0.533, 0.541]], door: [0.621, 0.53], way: [0.715, 0.638], who: [['leonie', 0.75, 0.605], ['ficelle', 0.44, 0.665]] },
  { id: 'maison-3', art: 'maison-3', steps: 7000, on: 'maison-2', chimney: [0.481, 0.044], windows: [[0.374, 0.233, 0.407, 0.242, 0.407, 0.283, 0.374, 0.275], [0.366, 0.362, 0.397, 0.371, 0.397, 0.408, 0.366, 0.4], [0.352, 0.484, 0.397, 0.497, 0.397, 0.535, 0.352, 0.524], [0.59, 0.335, 0.628, 0.322, 0.628, 0.39, 0.59, 0.402]], door: [0.61, 0.55], way: [0.685, 0.66], who: [['leonie', 0.75, 0.61], ['ficelle', 0.4, 0.665], ['astree', 0.575, 0.725]] },
  { id: 'prairie', art: 'prairie', steps: 1000, lamps: [[0.649, 0.3505, 0.668, 0.355, 0.6875, 0.35, 0.683, 0.382, 0.668, 0.385, 0.653, 0.382]], way: [0.497, 0.675], who: [['flocon', 0.655, 0.635]] },
  { id: 'grove', art: 'grove', steps: 1500, way: [0.5, 0.685], who: [['zephyr', 0.47, 0.655]] },
  { id: 'puits', art: 'puits', steps: 1500, way: [0.5, 0.69], who: [['odile', 0.69, 0.62]] },
  { id: 'garden', art: 'garden', steps: 2000, way: [0.46, 0.685], who: [['pomme', 0.6, 0.7, false, [0.56, 0.47, false]]] },
  { id: 'pond', art: 'pond', steps: 2000, way: [0.27, 0.565], who: [['gustave', 0.29, 0.625, true, [0.37, 0.5, true]]] },
  { id: 'etal', art: 'etal', steps: 2500, way: [0.5, 0.69], who: [['barnabe', 0.68, 0.645]] },
  { id: 'verger', art: 'verger', steps: 2500, way: [0.5, 0.69], who: [['baptiste', 0.6, 0.67]] },
  { id: 'fontaine', art: 'fontaine', steps: 3000, way: [0.456, 0.685], who: [['loutre', 0.7, 0.62]] },
  { id: 'serre', art: 'serre', steps: 3500, panes: [[0.4156, 0.2616, 0.578, 0.3036, 0.488, 0.4408, 0.298, 0.39], [0.3036, 0.396, 0.4856, 0.4436, 0.488, 0.533, 0.3036, 0.4828], [0.5835, 0.309, 0.6787, 0.379, 0.63, 0.39, 0.63, 0.55, 0.595, 0.57, 0.595, 0.405, 0.55, 0.413, 0.55, 0.5136, 0.4967, 0.53, 0.4967, 0.4408]], door: [0.617, 0.489], way: [0.628, 0.682], who: [['colimacon', 0.74, 0.61]] },
  { id: 'chaumiere', art: 'chaumiere', steps: 4000, chimney: [0.559, 0.261], windows: [[0.313, 0.465, 0.3495, 0.473, 0.3495, 0.512, 0.313, 0.508], [0.4385, 0.496, 0.477, 0.5045, 0.477, 0.5425, 0.4385, 0.538]], door: [0.652, 0.522], way: [0.672, 0.655], who: [['ficelle', 0.77, 0.625]] },
  { id: 'kiosque', art: 'kiosque', steps: 4000, lamps: [[0.404, 0.3833, 0.0135, 0.0125], [0.436, 0.3965, 0.0135, 0.0125], [0.4917, 0.3922, 0.0135, 0.0125], [0.531, 0.4008, 0.0135, 0.0125], [0.5707, 0.3922, 0.0135, 0.0125], [0.6257, 0.3932, 0.0135, 0.0125], [0.6533, 0.379, 0.0135, 0.0125]], way: [0.662, 0.655], who: [['grillon', 0.545, 0.68]] },
  { id: 'botte', art: 'botte', steps: 4500, chimney: [0.649, 0.04], windows: [[0.481, 0.243, 0.4884, 0.2333, 0.4974, 0.2313, 0.5048, 0.2329, 0.5163, 0.2392, 0.5227, 0.2472, 0.5213, 0.2831, 0.4801, 0.2821]], door: [0.62, 0.49], way: [0.61, 0.66], who: [['anatole', 0.75, 0.6]] },
  { id: 'boulangerie', art: 'boulangerie', steps: 5000, chimney: [0.292, 0.325], lamps: [[0.4195, 0.456, 0.5505, 0.441, 0.5505, 0.51, 0.4195, 0.5265], [0.3165, 0.519, 0.031, 0.03]], door: [0.667, 0.483], way: [0.635, 0.65], who: [['suzette', 0.74, 0.605]] },
  { id: 'cabane', art: 'cabane', steps: 5500, lamps: [[0.5047, 0.2853, 0.0172, 0.0178], [0.6935, 0.387, 0.711, 0.3915, 0.7285, 0.387, 0.725, 0.412, 0.712, 0.4165, 0.6955, 0.412]], door: [0.528, 0.337], way: [0.522, 0.668], who: [['renard', 0.65, 0.65]] },
  { id: 'moulin', art: 'moulin', steps: 6000, sails: [0.4166, 0.3053, 0.53, -0.65], windows: [[0.581, 0.353, 0.606, 0.347, 0.606, 0.379, 0.581, 0.3865], [0.4085, 0.431, 0.429, 0.4385, 0.4275, 0.4685, 0.4065, 0.46]], door: [0.604, 0.49], way: [0.72, 0.618], who: [['basile', 0.62, 0.68]] },
  { id: 'montgolfiere', art: 'montgolfiere', steps: 6500, cloth: [[0.4995, 0.163, 0.157, 0.152]], way: [0.522, 0.705], who: [['cigogne', 0.68, 0.65]] },
  { id: 'phare', art: 'phare', steps: 7500, windows: [[0.5295, 0.324, 0.558, 0.32, 0.558, 0.3525, 0.5295, 0.358]], panes: [[0.4715, 0.155, 0.581, 0.155, 0.581, 0.217, 0.4715, 0.217]], lamps: [[0.529, 0.195, 0.018, 0.02]], door: [0.578, 0.5], way: [0.65, 0.636], who: [['armel', 0.73, 0.61]] },
  { id: 'observatoire', art: 'observatoire', steps: 8000, lamps: [[0.4451, 0.4303, 0.0187, 0.0222]], door: [0.592, 0.511], way: [0.638, 0.665], who: [['astree', 0.735, 0.625]] },
];

// The folk of the island (film strips in ../art/moves): what they are called, how tall each is in points, and who never stops playing. stays: does not go
// out (outings.js): one sleeps, one fishes. pace: how fast against the others; glides: without a hop. Homes
// without folk of their own are filled from the top of this list.
window.PEOPLE = {
  anatole: { name: 'Anatole', high: 37 }, renard: { name: 'Le renard', high: 38 }, loutre: { name: 'La loutre', high: 35 }, grillon: { name: 'Le grillon', high: 36, plays: true }, colimacon: { name: 'Le colimaçon', high: 31, pace: 0.4, glides: true }, suzette: { name: 'Suzette', high: 34 }, barnabe: { name: 'Barnabé', high: 37 },
  ficelle: { name: 'Ficelle', high: 38 }, astree: { name: 'Astrée', high: 34 }, cigogne: { name: 'La cigogne', high: 47 }, armel: { name: 'Armel', high: 34 }, basile: { name: 'Basile', high: 36 }, baptiste: { name: 'Baptiste', high: 41 }, odile: { name: 'Odile', high: 31, pace: 0.55, glides: true },
  flocon: { name: 'Flocon', high: 29, stays: true }, zephyr: { name: 'Zéphyr', high: 36, plays: true }, gustave: { name: 'Gustave', high: 48, stays: true }, pomme: { name: 'Pomme', high: 34 }, leonie: { name: 'Léonie', high: 35 },
};
