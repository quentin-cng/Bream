// In a browser the history is one text in its storage; without that storage it lasts as long as the page.
import type { Shelf } from './historyStore';

const KEY = 'bream-history';

export const shelf: Shelf = {
  read() {
    try { return localStorage.getItem(KEY); } catch { return null; }
  },
  write(text) {
    try { localStorage.setItem(KEY, text); } catch { /* it lasts as long as the page */ }
  },
};
