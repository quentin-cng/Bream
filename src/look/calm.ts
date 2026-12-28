import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing } from 'react-native';

/** True when the phone asks for less movement. */
export function useCalm(): boolean {
  const [calm, setCalm] = useState(false);
  useEffect(() => {
    let here = true;
    AccessibilityInfo.isReduceMotionEnabled().then((on) => { if (here) setCalm(on); }, () => {});
    const heard = AccessibilityInfo.addEventListener('reduceMotionChanged', setCalm);
    return () => { here = false; heard.remove(); };
  }, []);
  return calm;
}

const ease = (t: number) => 1 - (1 - t) ** 3;

/** A number that glides to where it should be; the first one glides from `from`. */
export function useGlide(to: number, ms: number, from = to): number {
  const [at, setAt] = useState(from);
  const now = useRef(from);
  useEffect(() => {
    const start = now.current;
    if (start === to) return undefined;
    if (!ms) { now.current = to; setAt(to); return undefined; }
    let frame = 0;
    let began = 0;
    const step = (t: number) => {
      began ||= t;
      const share = Math.min(1, (t - began) / ms);
      now.current = start + (to - start) * ease(share);
      setAt(now.current);
      if (share < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [to, ms]);
  return at;
}

/** What comes and goes: `away` is 1 while it is out of sight and 0 when it is there; `there` stays true until it has gone. */
export function useComing(open: boolean, { come = 320, go = 220, wait = 0 } = {}): { away: Animated.Value; there: boolean } {
  const calm = useCalm();
  const away = useRef(new Animated.Value(1)).current;
  const [there, setThere] = useState(open);
  if (open && !there) setThere(true);
  useEffect(() => {
    const moving = Animated.timing(away, {
      toValue: open ? 0 : 1, delay: calm || !open ? 0 : wait, duration: calm ? 0 : open ? come : go,
      easing: open ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic), useNativeDriver: true,
    });
    moving.start(({ finished }) => { if (finished && !open) setThere(false); });
    return () => moving.stop();
  }, [open, calm, away, come, go, wait]);
  return { away, there };
}
