// The addresses of Bream, which the widgets and the card of a walk open. Anyone may call one: it shows a place and does nothing else.
// Taking this file in starts it: the shell does.
import { Linking } from 'react-native';

import { keep } from '../keep';
import { walker } from '../walk/here';
import { shell } from './state';

export function open(url: string) {
  // The first start is gone through first, and a walk that has just ended is not put away unkept.
  if (keep.get().hello === null || shell.get().over) return;
  if (url === 'bream://ile') shell.enter();
  else if (url === 'bream://marche' && walker.get().phase !== 'none') shell.walk(true);
  else if (url === 'bream://marche' || url === 'bream://accueil') shell.go('home');
}

Linking.addEventListener('url', ({ url }) => open(url));
Linking.getInitialURL().then((url) => { if (url) open(url); }, () => {});
