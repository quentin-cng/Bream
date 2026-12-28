// In a browser each picture is a text in its storage. When it does not fit there, or a frame is refused the storage, it lasts as long as the page.
import type { Pictures } from './islandStore';

const KEY = 'bream-app-picture'; // and then its name
const held = new Map<number, string>();

const each = (does: (key: string) => void) => {
  try { Object.keys(localStorage).filter((key) => key.startsWith(KEY)).forEach(does); } catch { /* there is no storage */ }
};

export const pictures: Pictures = {
  keep(at, uri) {
    held.set(at, uri);
    try { localStorage.setItem(`${KEY}-${at}`, uri); } catch { /* the page has it */ }
  },
  uri(at) {
    try { return held.get(at) ?? localStorage.getItem(`${KEY}-${at}`); } catch { return null; }
  },
  forget(but = []) {
    const stay = but.map((at) => `${KEY}-${at}`);
    for (const at of [...held.keys()]) if (!but.includes(at)) held.delete(at);
    each((key) => { if (!stay.includes(key)) localStorage.removeItem(key); });
  },
};
