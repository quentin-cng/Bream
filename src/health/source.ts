/** What Health knows of a day. null: nothing to be seen, which is not 0 and never "refused": Apple does not tell. */
export type Day = {
  date: string; // YYYY-MM-DD, the phone's own time zone
  steps: number | null;
  metres: number | null;
  floors: number | null;
  minutes: number | null; // of exercise
  kcal: number | null; // active energy
};

/** A weighing: the moment (milliseconds since 1970) and kilograms. */
export type Weight = { at: number; kg: number };

// new: Health was never asked. asked: it was, and Apple does not say what the answer was. none: there is no Health here.
export type HealthStatus = 'new' | 'asked' | 'none' | 'error';

export interface HealthSource {
  /** True only in a browser: the days are made up, and every screen says « Exemple ». */
  example: boolean;
  /** About steps alone: is there something the island can count? */
  status(): Promise<HealthStatus>;
  /** Android up to 13, where Health is an app of its own: it is not there yet, or too old, and can be installed. The status is 'none'. */
  toInstall?(): Promise<boolean>;
  /** There are kinds Bream reads that were never asked for: it was linked when it read steps only. */
  missing(): Promise<boolean>;
  /** The phone's own sheet, once, for everything that is read. */
  connect(): Promise<HealthStatus>;
  /** Body weight, read and written, has a question of its own: put it when its page is opened. False: there is no weight here. */
  askWeight(): Promise<boolean>;
  /** The weighings of the last two years, the oldest first. None also when reading was refused: Apple does not tell. */
  weights(): Promise<Weight[]>;
  /** Writes one weighing of now. False when it was not written. */
  addWeight(kg: number): Promise<boolean>;
  /** Takes away the weighing of that moment. False when it cannot: Health lets an app take away only what it wrote itself. */
  removeWeight(at: number): Promise<boolean>;
  /** Every step since a moment (milliseconds since 1970), for the island's book. */
  since(moment: number): Promise<number | null>;
  /** Every day of the stretch, both ends included, in order, empty ones too. */
  days(from: string, to: string): Promise<Day[]>;
  /** Steps of the 24 hours of a day; the hour that comes twice in October is one. */
  hours(day: string): Promise<(number | null)[]>;
  /** The first day that can be read. */
  begins(): Promise<string | null>;
  /** Calls when Health has something new; gives back how to stop. */
  watch(changed: () => void): () => void;
}
