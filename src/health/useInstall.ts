import { useEffect, useState } from 'react';

import { source } from '../walk/source';
import type { HealthStatus } from './source';

/** Whether Santé Connect is still to be installed. Asked with each new status: back from the Store it is another one. */
export function useInstall(status: HealthStatus | 'waiting'): boolean {
  const [can, setCan] = useState(false);
  useEffect(() => {
    if (status !== 'none') return undefined;
    let here = true;
    source.toInstall?.().then((more) => { if (here) setCan(more); }, () => {});
    return () => { here = false; };
  }, [status]);
  return status === 'none' && can;
}
