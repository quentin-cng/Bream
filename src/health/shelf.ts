// The history kept for the next start, in one file. It lies with the caches: Apple does not allow what Health says into the iCloud
// backup, and Health can say it all again. It is written aside and then moved into place, so that it is there whole or not at all.
import { File, Paths } from 'expo-file-system';

import type { Shelf } from './historyStore';

const MAIN = 'history.json';
const ASIDE = 'history.json.new';
const file = (name: string) => new File(Paths.cache, name);

export const shelf: Shelf = {
  read() {
    // The one written aside is whole when the app was ended between taking the old one away and moving it there.
    const found = [MAIN, ASIDE].map(file).find((each) => each.exists);
    return found ? found.textSync() : null;
  },
  write(text) {
    const aside = file(ASIDE);
    aside.write(text);
    aside.moveSync(file(MAIN), { overwrite: true });
  },
};
