// The pictures of the island as files in the app's documents, island-<when>.png.
import { File, Paths } from 'expo-file-system';

import type { Pictures } from './islandStore';

const name = (at: number) => `island-${at}.png`;

export const pictures: Pictures = {
  keep(at, data) {
    new File(Paths.document, name(at)).write(data.slice(data.indexOf(',') + 1), { encoding: 'base64' });
  },
  uri(at) {
    const file = new File(Paths.document, name(at));
    return file.exists ? file.uri : null;
  },
  forget(but = []) {
    const stay = but.map(name);
    try {
      for (const entry of Paths.document.list()) {
        if (entry instanceof File && /^island-\d+\.png$/.test(entry.name) && !stay.includes(entry.name)) entry.delete();
      }
    } catch (error) {
      console.warn('Bream could not remove an old picture of the island', error);
    }
  },
};
