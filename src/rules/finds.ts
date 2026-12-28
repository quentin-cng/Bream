// The finds: what one picks up on the way when the week's small challenge is done (docs/design/2026-12-26-app/PLAN.md, section 14). 52 of
// them, 13 for each season, each season in the order in which they are found. Nothing shows them: they are written down and counted. The id
// is what is kept: never rename one.

type Season = 'hiver' | 'printemps' | 'ete' | 'automne';
type Find = { id: string; season: Season };

export const SEASONS: Season[] = ['hiver', 'printemps', 'ete', 'automne'];

const of = (season: Season, ids: string[]): Find[] => ids.map((id) => ({ id, season }));

export const FINDS: Find[] = [
  ...of('hiver', ['pomme-pin', 'plume-geai', 'bille', 'galet-perce', 'gui', 'cle', 'eglantine', 'feuille-givree', 'bouton', 'lichen', 'pompon', 'patte-renard', 'chaton']),
  ...of('printemps', ['paquerette', 'violette', 'plume-pie', 'escargot', 'ruban-bleu', 'cerisier', 'trefle', 'pissenlit', 'muguet', 'de-coudre', 'bourgeon', 'caillou-blanc', 'myosotis']),
  ...of('ete', ['coque', 'fraise', 'coquelicot', 'patelle', 'verre-poli', 'mue-cigale', 'lavande', 'plume-colvert', 'saint-jacques', 'epi', 'galet-coeur', 'grelot', 'mure']),
  ...of('automne', ['gland', 'marron', 'erable', 'samare', 'noisette', 'plume-faisan', 'noix', 'faine', 'ginkgo', 'prunelle', 'pince-linge', 'silex', 'ecorce']),
];

export const seasonOf = (day: string): Season => SEASONS[Math.floor((Number(day.slice(5, 7)) % 12) / 3)];

/**
 * The find of a week, `today` its Monday: the first of the season that one does not have. A season can have 14 Mondays and has 13 things:
 * then the next season begins early. null: one has them all.
 */
export function nextFind(found: { id: string }[], today: string): Find | null {
  const had = new Set(found.map((find) => find.id));
  const now = SEASONS.indexOf(seasonOf(today));
  for (let i = 0; i < SEASONS.length; i++) {
    const season = SEASONS[(now + i) % SEASONS.length];
    const next = FINDS.find((find) => find.season === season && !had.has(find.id));
    if (next) return next;
  }
  return null;
}
