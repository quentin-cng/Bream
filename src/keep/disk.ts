// The files of the save. Each is written aside and then moved into place, so that it is there whole or not at all. What Health said of the
// walker may not go into iCloud (App Review 5.1.3): the fields of HEALTH lie in a file of their own where no backup takes it along, the rest
// in the app's documents. The store sees one text.
import { File, Paths } from 'expo-file-system';

import { phone } from '../phone';
import type { Disk } from './store';

const HEALTH = ['body', 'weight', 'weighings'];
const ENDINGS = ['', '.new', '.before'];
const apart = phone.privateFolder() ?? Paths.document;
const keepFile = (ending: string) => new File(Paths.document, `keep.json${ending}`);
const healthFile = (ending: string) => new File(apart, `health.json${ending}`);

function text(file: File): string | null {
  try {
    return file.exists ? file.textSync() : null;
  } catch {
    return null;
  }
}

/** null when it is nothing a save can be made of. */
function object(value: string | null): Record<string, unknown> | null {
  try {
    const found: unknown = JSON.parse(value ?? 'null');
    return typeof found === 'object' && found !== null && !Array.isArray(found) ? found as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

/** The save as the two texts of the two files. */
function split(value: string): [rest: string, health: string | null] {
  const rest = object(value);
  if (!rest) return [value, null]; // no save: there is nothing of Health in it
  const health = Object.fromEntries(HEALTH.map((key) => [key, rest[key]]));
  for (const key of HEALTH) delete rest[key];
  return [JSON.stringify(rest), JSON.stringify(health)];
}

function replace(file: (ending: string) => File, value: string) {
  const aside = file('.new');
  aside.write(value);
  aside.moveSync(file(''), { overwrite: true });
}

export const disk: Disk = {
  // The one written aside is whole when the app was ended between taking the old one away and moving it there. Each of the two files has its
  // own three: one that is broken never takes the other with it.
  texts() {
    const health = ENDINGS.map((ending) => object(text(healthFile(ending)))).find((found) => found !== null);
    const texts = ENDINGS.map((ending) => text(keepFile(ending)));
    if (!health) return texts; // a save from before has these fields in itself
    const whole = texts.map((value) => {
      const rest = object(value);
      return rest ? JSON.stringify({ ...rest, ...health }) : value;
    });
    return texts.some((value) => object(value)) ? whole : [...whole, JSON.stringify(health)];
  },
  putAside(value) {
    const [rest, health] = split(value);
    if (health !== null) healthFile('.before').write(health);
    keepFile('.before').write(rest);
  },
  write(value) {
    const [rest, health] = split(value);
    if (health !== null) replace(healthFile, health);
    replace(keepFile, rest);
  },
  erase() {
    for (const file of [keepFile, healthFile]) for (const ending of ENDINGS) if (file(ending).exists) file(ending).delete();
  },
};
