// The island on a phone: the view of modules/bream-island, which has the same name on iPhone and Android. In a browser: IslandView.web.tsx.
import { requireNativeView } from 'expo';
import { useImperativeHandle, useRef, type ComponentType, type Ref } from 'react';
import type { NativeSyntheticEvent, ViewProps } from 'react-native';

import type { IslandViewProps } from './islandViewProps';

export type { IslandHandle, IslandViewProps } from './islandViewProps';

type Native = { send(json: string): Promise<void> };

const BreamIsland = requireNativeView('BreamIsland') as ComponentType<ViewProps & {
  ref?: Ref<Native>;
  front: boolean;
  onMessage(event: NativeSyntheticEvent<{ data: string }>): void;
}>;

export function IslandView({ ref, front, hear, style }: IslandViewProps) {
  const view = useRef<Native>(null);

  // The view keeps what is sent until the page is ready.
  useImperativeHandle(ref, () => ({
    tell(message) {
      view.current?.send(JSON.stringify(message)).catch((error) => console.warn('The island could not be told', error));
    },
  }), []);

  return (
    <BreamIsland
      ref={view} front={front} style={style} pointerEvents={front ? 'auto' : 'none'}
      onMessage={({ nativeEvent }) => hear(JSON.parse(nativeEvent.data))}
    />
  );
}
