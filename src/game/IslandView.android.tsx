// The island on Android: the same view as IslandView.tsx. React Native may put the native view on the screen after the app has begun to
// speak to it, and what is said until then is turned away: so it is said again, in the order it was said in.
import { requireNativeView } from 'expo';
import { useImperativeHandle, useRef, type ComponentType, type Ref } from 'react';
import type { NativeSyntheticEvent, ViewProps } from 'react-native';

import type { IslandViewProps } from './islandViewProps';

export type { IslandHandle, IslandViewProps } from './islandViewProps';

type Native = { send(json: string): Promise<void> };

const BreamIsland = requireNativeView('BreamIsland') as ComponentType<ViewProps & {
  ref?: Ref<Native>;
  open: boolean;
  front: boolean;
  onMessage(event: NativeSyntheticEvent<{ data: string }>): void;
}>;

export function IslandView({ ref, open, front, hear, style }: IslandViewProps) {
  const view = useRef<Native>(null);
  const said = useRef(Promise.resolve());

  // The view keeps what is sent until the page is ready.
  useImperativeHandle(ref, () => ({
    tell(message) {
      const json = JSON.stringify(message);
      const tell = async (again: number): Promise<void> => {
        try {
          await view.current?.send(json);
        } catch (error) {
          if (!again) { console.warn('The island could not be told', error); return; }
          await new Promise((go) => setTimeout(go, 50));
          await tell(again - 1);
        }
      };
      said.current = said.current.then(() => tell(100));
    },
  }), []);

  return (
    <BreamIsland
      ref={view} open={open} front={front} style={style}
      onMessage={({ nativeEvent }) => hear(JSON.parse(nativeEvent.data))}
    />
  );
}
