// The files of the kept walks, written aside and then moved into place, as the app's own save (src/keep/). They hold what Health says too,
// so they lie where no backup takes them along (in the documents where the phone has no such place).
import { File, Paths } from 'expo-file-system';

import type { Disk } from '../keep/store';
import { phone } from '../phone';

const MAIN = 'walks.json';
const ASIDE = 'walks.json.new';
const BEFORE = 'walks.json.before';
const apart = phone.privateFolder() ?? Paths.document;
const file = (name: string) => new File(apart, name);

function text(name: string): string | null {
  try {
    const found = file(name);
    return found.exists ? found.textSync() : null;
  } catch {
    return null;
  }
}

export const disk: Disk = {
  texts: () => [MAIN, ASIDE, BEFORE].map(text),
  putAside: (value) => file(BEFORE).write(value),
  write(value) {
    const aside = file(ASIDE);
    aside.write(value);
    aside.moveSync(file(MAIN), { overwrite: true });
  },
  erase() {
    for (const name of [MAIN, ASIDE, BEFORE]) if (file(name).exists) file(name).delete();
  },
};
