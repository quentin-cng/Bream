// What the energy of a walk is worked out with: the weighings, the newest last, and only while the weight is followed. After « Arrêter le
// suivi » nothing reads them.
import { source } from '../health/here';
import type { Weight } from '../health/source';
import { keep } from '../keep';

export async function weighings(): Promise<Weight[]> {
  if (!keep.get().weight.on) return [];
  const found = await source.weights().catch(() => []);
  return [...found, ...keep.get().weighings].sort((a, b) => a.at - b.at);
}
