// The small pictures of the cards one has received: a file each in the app's documents, card-<id>.jpg, beside the save that lists them. In a
// browser: cards.web.ts.
import { File, Paths } from 'expo-file-system';

const name = (id: string) => `card-${id}.jpg`;

export const cardPictures = {
  keep(id: string, data: string) { // data: a JPEG as a data: address
    new File(Paths.document, name(id)).write(data.slice(data.indexOf(',') + 1), { encoding: 'base64' });
  },
  uri(id: string): string | null {
    const file = new File(Paths.document, name(id));
    return file.exists ? file.uri : null;
  },
  /** All but these go. */
  sweep(ids: string[]) {
    const stay = new Set(ids.map(name));
    try {
      for (const entry of Paths.document.list()) {
        if (entry instanceof File && /^card-\w+\.jpg$/.test(entry.name) && !stay.has(entry.name)) entry.delete();
      }
    } catch (error) {
      console.warn('Bream could not remove the picture of a card', error);
    }
  },
};
