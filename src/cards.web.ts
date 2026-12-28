// In a browser each picture is one text in its storage, up to MOST characters in all: the island is saved there too and must find room.
// What does not fit lasts as long as the page.
const KEY = 'bream-app-card-';
const MOST = 1_500_000;
const held = new Map<string, string>();

export const cardPictures = {
  keep(id: string, data: string) {
    held.set(id, data);
    try {
      const kept = Object.keys(localStorage).filter((key) => key.startsWith(KEY)).reduce((sum, key) => sum + localStorage.getItem(key)!.length, 0);
      if (kept + data.length < MOST) localStorage.setItem(KEY + id, data);
    } catch { /* it lasts as long as the page */ }
  },
  uri(id: string): string | null {
    try { return held.get(id) ?? localStorage.getItem(KEY + id); } catch { return held.get(id) ?? null; }
  },
  sweep(ids: string[]) {
    const stay = new Set(ids);
    for (const id of held.keys()) if (!stay.has(id)) held.delete(id);
    try {
      for (const key of Object.keys(localStorage)) if (key.startsWith(KEY) && !stay.has(key.slice(KEY.length))) localStorage.removeItem(key);
    } catch { /* there was none */ }
  },
};
