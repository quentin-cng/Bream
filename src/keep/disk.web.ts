// In a browser the save is one text in its storage. A frame of another site may be refused that storage: then it lasts as long as the page.
import type { Disk } from './store';

const KEY = 'bream-app-keep';

// The same page opened twice: what the other one writes is newer. This one keeps nothing more, and begins anew when it is looked at again.
let old = false;
window.addEventListener('storage', ({ key }) => { if (key === KEY) old = true; });
const look = () => { if (old && !document.hidden) window.location.reload(); };
document.addEventListener('visibilitychange', look);
window.addEventListener('focus', look);

export const disk: Disk = {
  texts() {
    try { return [localStorage.getItem(KEY)]; } catch { return []; }
  },
  putAside() {},
  write(value) {
    if (old) return;
    try { localStorage.setItem(KEY, value); } catch { /* it lasts as long as the page */ }
  },
  erase() {
    try { localStorage.removeItem(KEY); } catch { /* there was none */ }
  },
};
