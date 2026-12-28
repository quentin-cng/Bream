// A kept walk into Health Connect: when it was and when it rested, its name and that it was a walk, nothing else. Its steps, metres and
// energy would be counted twice beside the phone's own, and its way stays on the phone. The library and the writing are handed in, so
// that it is tried without a phone.
import type * as HealthConnect from 'react-native-health-connect';

import type { Walk } from './walker';

type Library = Pick<typeof HealthConnect, 'SdkAvailabilityStatus' | 'getSdkStatus' | 'initialize' | 'getGrantedPermissions'
  | 'requestPermission' | 'readRecords'>;

/** A part of a session: from, to (milliseconds since 1970) and Health Connect's number for what it was. */
export type Segment = [from: number, to: number, type: number];

/** BreamWalkModule.kt. The library can write no segment without a lap beside it, and a walk has no laps. */
export type Insert = (id: string, title: string, start: number, end: number, segments: Segment[]) => Promise<void>;

const KIND = 'ExerciseSession';
const WALKED = 64; // ExerciseSegment's walking and pause
const RESTED = 39;
const WRITE = { accessType: 'write', recordType: KIND } as const;
const may = (granted: { accessType: string; recordType: string }[]) =>
  granted.some(({ accessType, recordType }) => accessType === WRITE.accessType && recordType === WRITE.recordType);

// Walking and resting in turn, so that Health Connect counts the walking alone. A walk without a pause needs none.
function parts({ start, end, pauses = [] }: Walk): Segment[] {
  if (!pauses.length) return [];
  const all: Segment[] = [];
  let from = start;
  for (const [pause, resume] of pauses) {
    all.push([from, pause, WALKED], [pause, resume, RESTED]);
    from = resume;
  }
  all.push([from, end, WALKED]);
  return all.filter(([a, b]) => b > a); // Health Connect takes none without a length
}

/** True when the walk is there afterwards. `ask`: true the one time the leave to write may still be asked for. */
export async function writeWalk(library: Library, insert: Insert, walk: Walk, title: string, ask: () => boolean): Promise<boolean> {
  if (!(walk.end > walk.start)) return false; // the clock played a trick
  if ((await library.getSdkStatus()) !== library.SdkAvailabilityStatus.SDK_AVAILABLE || !(await library.initialize())) return false;
  let granted: { accessType: string; recordType: string }[] = await library.getGrantedPermissions();
  if (!may(granted) && ask()) granted = await library.requestPermission([WRITE]);
  if (!may(granted)) return false;
  const [startTime, endTime] = [new Date(walk.start).toISOString(), new Date(walk.end).toISOString()];
  const id = `bream-walk-${walk.id}`; // the same walk written again takes the place of itself
  await insert(id, title, walk.start, walk.end, parts(walk));
  const { records } = await library.readRecords(KIND, { timeRangeFilter: { operator: 'between', startTime, endTime } });
  return records.some(({ metadata }) => metadata?.clientRecordId === id);
}
