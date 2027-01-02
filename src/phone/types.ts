// What the phone itself can do for the app (docs/design/2026-12-26-app/PLAN.md, section 11).
import type { Reminder } from '../rules/reminders';

export type SharedFile = {
  name: string;
  type: 'image/png' | 'text/csv' | 'application/json' | 'application/gpx+xml' | 'video/mp4';
  base64?: string;
  text?: string;
  file?: string | Blob; // one that is there already: on a phone where it lies, from where it is taken; in a browser the file itself
};

export type May = 'new' | 'yes' | 'no';

export type Phone = {
  /** A row or key for something that cannot be done here is not shown. */
  can: { feel: boolean; share: boolean; pick: boolean; remind: boolean };
  feel(kind: 'light' | 'tick' | 'done'): void;
  /** The address of a folder of the app that no backup takes along, for what Health said; it is there and marked when this answers. null: the
   *  phone cannot, and the documents are used. */
  privateFolder(): string | null;
  /** The phone's own sheet. false: it was closed without sending. */
  share(files: SharedFile[]): Promise<boolean>;
  /** One picture of the library, without a permission: a data: address, at most 1 600 pixels long, upright. null: none was chosen. */
  pick(): Promise<string | null>;
  remind: {
    may(): Promise<May>;
    ask(): Promise<'yes' | 'no'>;
    /** Replaces everything that was planned before. */
    plan(list: Reminder[]): Promise<void>;
    /** Calls when a reminder is touched while the app is running; gives back how to stop. */
    touched(then: () => void): () => void;
  };
};
