// The island in a browser: its page in a frame, spoken with by postMessage, { bream: message } both ways. tools/studio/web.mjs lays the page
// beside the app, in game/.
import { useEffect, useEffectEvent, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import type { IslandViewProps } from './islandViewProps';

export type { IslandHandle, IslandViewProps } from './islandViewProps';

export function IslandView({ ref, front, hear, style }: IslandViewProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const waiting = useRef<object[]>([]);
  const [there, setThere] = useState(false); // it has drawn itself
  const passOn = useEffectEvent(hear);

  // The island weighs more than the rest together. Its frame waits until the app is there: else the page counts as loading, and a site that
  // frames it shows nothing, until the last tree has come.
  const [begun, setBegun] = useState(() => document.readyState === 'complete');
  useEffect(() => {
    if (begun) return undefined;
    const begin = () => setBegun(true);
    window.addEventListener('load', begin);
    return () => window.removeEventListener('load', begin);
  }, [begun]);

  // To any origin: a page shut into a frame of another site has none that could be named. Only our own frame is spoken to.
  const post = (message: object) => frame.current?.contentWindow?.postMessage({ bream: message }, '*');

  useImperativeHandle(ref, () => ({
    tell(message) {
      if (ready.current) post(message);
      else waiting.current.push(message);
    },
  }), []);

  // Before anything is painted, so that no word of the page comes before someone listens.
  useLayoutEffect(() => {
    const listen = (event: MessageEvent) => {
      if (!frame.current || event.source !== frame.current.contentWindow) return;
      const message = event.data?.bream;
      if (typeof message?.type !== 'string') return;
      if (message.type === 'ready') {
        ready.current = true;
        waiting.current.splice(0).forEach(post);
      }
      if (message.type === 'there') setThere(true);
      passOn(message);
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, []);

  // Behind a screen of the app no finger touches it: what lies over it is moved.
  return (
    <View style={[style, { pointerEvents: front ? 'auto' : 'none' }]}>
      {begun && (
        <iframe
          ref={frame}
          title="Ton île"
          src="./game/index.html?app"
          tabIndex={front ? 0 : -1}
          style={{ display: 'block', width: '100%', height: '100%', border: 0, colorScheme: 'light', opacity: there ? 1 : 0, transition: 'opacity .4s', pointerEvents: front ? 'auto' : 'none' }}
        />
      )}
    </View>
  );
}
