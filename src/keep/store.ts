// The one save of the app, over whatever the platform keeps files in (disk.ts, disk.web.ts).
import { fresh, read, write, type Save } from './save';

export type Disk = {
  texts(): (string | null)[]; // what there is of the save, the one to take first
  putAside(text: string): void; // the file of the last start, for the day the main one is broken
  write(text: string): void;
  erase(): void; // all of them
};

export function createKeep(disk: Disk, today: () => string) {
  let save: Save | null = null;
  let later: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();

  const flush = () => {
    if (later === undefined || !save) return;
    clearTimeout(later);
    later = undefined;
    try { disk.write(write(save)); } catch (error) { console.warn('Bream could not keep its save', error); }
  };
  const gather = () => { later ??= setTimeout(flush, 300); };

  // Read at the first call, at once: a screen never sees the defaults first.
  const get = (): Save => {
    if (save) return save;
    const day = today();
    for (const file of disk.texts()) {
      save = read(file, day);
      if (!save) continue;
      try { disk.putAside(file!); } catch (error) { console.warn('Bream could not put its save aside', error); }
      return save;
    }
    save = fresh(day);
    gather(); // the day of the first start is kept
    return save;
  };

  const changed = (next: Save) => {
    save = next;
    listeners.forEach((listener) => listener());
  };

  return {
    get,
    set(change: Partial<Save>) {
      changed({ ...get(), ...change });
      gather();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    flush,
    /** « Tout effacer »: no file of before stays behind. */
    erase() {
      clearTimeout(later);
      later = undefined;
      try { disk.erase(); } catch (error) { console.warn('Bream could not erase its save', error); }
      changed(fresh(today()));
      gather();
      flush();
    },
  };
}
