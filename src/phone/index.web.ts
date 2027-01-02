// The phone in a browser: the browser's share sheet where it takes files and a download otherwise, a file field for a picture. No knock
// and no reminders.
import type { Phone, SharedFile } from './types';

export type { May, Phone, SharedFile } from './types';

const MOST = 1600; // pixels of the long side of a picture

const fileOf = ({ name, type, base64, text, file }: SharedFile) =>
  new File([file ?? (base64 === undefined ? text ?? '' : Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)))], name, { type });

const sheet = (files: File[]) => typeof navigator !== 'undefined' && !!navigator.canShare?.({ files });

// A frame that was walled off may not save a file, and says nothing when it tries. From inside one of another site only the wall shows,
// not what it lets through: then it counts as closed.
function downloads(): boolean {
  if (typeof document === 'undefined') return false;
  const frame = window.frameElement as HTMLIFrameElement | null; // null also in a frame of another site
  if (frame?.hasAttribute('sandbox')) return frame.sandbox.contains('allow-downloads');
  return self.origin !== 'null' || location.protocol === 'file:';
}

function download(file: File) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

async function jpeg(file: Blob): Promise<string> {
  const picture = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const share = Math.min(1, MOST / Math.max(picture.width, picture.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(picture.width * share);
  canvas.height = Math.round(picture.height * share);
  const paper = canvas.getContext('2d')!;
  paper.fillStyle = '#fff'; // under what is see-through
  paper.fillRect(0, 0, canvas.width, canvas.height);
  paper.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return canvas.toDataURL('image/jpeg', 0.9);
}

export const phone: Phone = {
  can: {
    feel: false,
    share: sheet([new File([''], 'a.csv', { type: 'text/csv' })]) || downloads(),
    pick: typeof document !== 'undefined',
    remind: false,
  },

  feel() {},
  privateFolder: () => null,

  async share(list) {
    const files = list.map(fileOf);
    if (sheet(files)) {
      try {
        await navigator.share({ files });
        return true;
      } catch (error) {
        if ((error as Error).name === 'AbortError') return false; // closed
        console.warn('Bream could not open the share sheet', error); // not allowed here, or too long after the touch
      }
    }
    if (!downloads()) return false;
    files.forEach(download);
    return true;
  },

  pick: () => new Promise((resolve, reject) => {
    const field = document.createElement('input');
    field.type = 'file';
    field.accept = 'image/*';
    field.oncancel = () => resolve(null);
    field.onchange = () => {
      const file = field.files?.[0];
      if (file) jpeg(file).then(resolve, reject);
      else resolve(null);
    };
    field.click();
  }),

  remind: {
    may: async () => 'no',
    ask: async () => 'no',
    plan: async () => {},
    touched: () => () => {},
  },
};
