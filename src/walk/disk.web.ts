// In a browser the walks are one text in its storage.
import type { Disk } from '../keep/store';

const KEY = 'bream-walks';

export const disk: Disk = {
  texts() {
    try { return [localStorage.getItem(KEY)]; } catch { return []; }
  },
  putAside() {},
  write(value) {
    try { localStorage.setItem(KEY, value); } catch { /* it lasts as long as the page */ }
  },
  erase() {
    try { localStorage.removeItem(KEY); } catch { /* there was none */ }
  },
};
