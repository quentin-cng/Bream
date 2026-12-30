# Bream

Version 0.3, décembre 2026 : une île plus grande, et qui vit. La 0.2 et le premier prototype restent dans l’historique.

**Tu marches, ton île grandit.** Bream est une app de marche, en français, pour des adultes qui veulent bouger plus. Au milieu de la barre, un bouton ouvre une petite île qui flotte : tu y poses des dessins à l’encre, tes vrais pas les peignent à l’aquarelle, et quelqu’un vient y habiter. Elle a 31 places, et un dessin posé sur les cartes se range sans perdre ses pas.

| Accueil | En balade | L’île |
|---|---|---|
| ![L’accueil : l’île, les pas du jour et le bouton pour partir en balade](docs/pictures/accueil.webp) | ![Une marche en cours : le moulin se peint avec les pas](docs/pictures/marche.webp) | ![L’île en plein écran le soir, un moulin à moitié peint et les dessins à poser](docs/pictures/ile.webp) |

Ce qu’il y a : un premier démarrage où tes pas du jour peignent un premier dessin, l’accueil (objectif, série, semaine), « Partir en balade » (une marche enregistrée qui peint devant toi, avec ou sans le chemin, pendant que l’île marche sur ses jambes), des habitants à qui parler, et qui vont se voir les uns les autres, une trouvaille pour chaque défi de la semaine réussi, des sons que l’on coupe dans le Profil, un plan de huit semaines, Progrès (jour, semaine, mois, année, records, succès), le poids pour qui veut le suivre, Amis (montrer son île en image, visiter celle d’un ami), des rappels, le Profil et le jeu de l’île. Sur iPhone, un widget montre les pas du jour et l’île, et une marche se suit sur l’écran verrouillé. Les pas viennent d’Apple Santé sur iPhone, de Santé Connect sur Android. Dans le navigateur, les journées sont inventées et marquées « Exemple ». Il n’y a ni compte, ni serveur, ni achat : tout reste sur le téléphone.

## Nouveau dans la 0.3

- **L’île vit.** Ses habitants se promènent et vont se voir ; touchés, ils disent parfois un mot. Pendant une balade, l’île marche sur ses jambes.
- **On la regarde de près.** Deux doigts la rapprochent, un doigt s’y promène.
- **Elle est plus grande** : 31 places au lieu de 19. Un dessin posé sur les cartes se range avec ses pas.
- **Un premier démarrage qui peint** : on choisit un dessin, et les pas du jour le colorent.
- **Tes trouvailles** : un objet pour chaque défi de la semaine réussi. Leurs dessins sont provisoires.
- **Des sons**, chacun avec son réglage dans Profil, et un bouton jour ou nuit sur l’île.
- **Des pas plus justes** : le nombre du jour ne redescend plus.

Une île commencée avec la 0.2 continue comme elle est : on installe la 0.3 par-dessus, sans rien désinstaller.

## Démarrer

Il faut [Node 24](https://nodejs.org). Une fois :

```sh
npm ci
```

Puis une commande, selon l’endroit :

| Où | Commande | Il faut en plus |
|---|---|---|
| Simulateur iPhone | `npm run ios` | un Mac, Xcode, CocoaPods (`brew install cocoapods`) |
| Android | `npm run android` | Android Studio (SDK et JDK 17) ; un émulateur déjà créé, que la commande lance, ou un téléphone en débogage USB |
| Navigateur | `npm run web` | rien de plus ; ouvre l’adresse affichée |

**Une deuxième app Android pour essayer.** Dans `android`, `NODE_ENV=production ./gradlew :app:assembleRelease -Ptryout` construit « Bream essai » : elle s’installe à côté de Bream et a sa propre île.

La première construction iPhone ou Android est longue. Plusieurs simulateurs ou émulateurs ? Avec `-- --device` derrière la commande, tu choisis dans une liste. Au premier démarrage, tu choisis un dessin, puis l’app demande à lire tes pas : autorise tout (sur iPhone, « Autoriser » ne s’allume qu’après tes choix).

**Regarder de près.** Deux doigts rapprochent l’île, un doigt s’y promène. Cinq secondes sans y toucher, ou deux touches sur le ciel, et on la revoit en entier.

**Peindre sans marcher.** Il faut un dessin à peindre sur l’île : celui du premier démarrage, ou un autre que tu y glisses. Tant qu’aucun pas n’est compté, l’app propose « Essayer avec le doigt » ; sinon, c’est « Marcher au doigt », vers le bas de Profil, sous « Pour essayer ». Garde ensuite le doigt sur « Marcher », le bouton aux bottes de l’île (le grand bouton vert de l’accueil, lui, enregistre une vraie marche). Dans le navigateur il n’y a pas de vraie Santé : « Relier Apple Santé » y donne des journées d’exemple.

**Ce qui surprend, sans gravité :**

- `npm ci` annonce une vingtaine d’avis de sécurité. Ils touchent les outils d’Expo qui construisent l’app ; aucun des paquets en cause n’est dans l’app elle-même.
- Android s’ouvre parfois sur un écran rouge, « Unable to load script » : l’app n’a pas encore trouvé son serveur. Ferme-la et rouvre-la ; « RELOAD » laisse une page blanche.
- `npm run ios` change une ligne de `ios/Podfile.lock` : une empreinte où Expo met le chemin de ton dossier.
- Le simulateur d’iOS 27 écrit beaucoup d’erreurs dans le terminal (`com.apple…`, « 'WEBP' … err=-50 »). Toutes les images s’affichent.

Sur un vrai iPhone : ouvre `ios/Bream.xcworkspace` dans Xcode, onglet *Signing & Capabilities*, choisis ton équipe pour les deux cibles, Bream et BreamWidget (aucune n’est écrite dans le projet). Si Xcode répond que `com.bream.app` est déjà pris, remplace ce nom par un autre partout dans `ios/`, `modules/` et `app.json`. Ne lance jamais `expo prebuild` : `ios/` et `android/` sont tenus à la main.

## Tests

```sh
npm run typecheck      # les types
npm test               # les règles et l’app
npm run test:island    # la page de l’île (sur Mac, avec Chrome et ImageMagick)
npm run test:app       # tous les écrans dans le navigateur (après « npm run web » une fois)
```

`node tests/island/all.mjs --safari` rejoue la page avec le moteur de Safari, et `node tests/island/all.mjs state shapes` seulement ces deux-là. `node tests/app/all.mjs` prend les mêmes mots.

## Comment les morceaux se parlent

1. L’île est une seule page web, en JavaScript simple sur un canvas : `modules/bream-island/game/`.
2. Tout le reste est une app Expo en TypeScript : `src/`.
3. Sur téléphone la page s’affiche dans une vue native (`modules/bream-island`), dans le navigateur dans un cadre (`src/game/IslandView.web.tsx`).
4. L’app parle à la page par `window.fromApp(message)`, la page répond par des messages (`src/game/answerIsland.ts`).
5. Seule la page écrit l’île ; l’app garde le dernier résumé qu’elle en a reçu.
6. Les pas viennent de `src/health/` : Apple Santé, Santé Connect, ou les exemples du navigateur.
7. Chaque pas compte une fois et une seule : `modules/bream-island/game/steps.js`.
8. Les règles (objectif, série, semaine) sont des fonctions pures dans `src/rules/`, avec leurs tests.
9. L’app a sa sauvegarde (`src/keep/`), l’île la sienne : les anciennes doivent toujours se relire.
10. La marche passe par `src/walk/` et `modules/bream-walk`, les rappels et le partage par `modules/bream-phone`.
11. Le widget et la carte d’une marche sont dans `ios/BreamWidget` ; l’app leur donne ses nombres et ses mots (`src/phone/outside.ts`).

## Par rapport à la première version

| Resté | Nouveau | Retiré |
|---|---|---|
| l’idée : marcher fait grandir une île ; le nom ; la barre à cinq places, l’île au milieu ; les projets iOS et Android ; Santé Connect | l’île, ses dessins et ses habitants ; Apple Santé ; « Marcher », le plan, Progrès, le poids, les images entre amis, les rappels, le widget ; la version du navigateur | le plateau isométrique, l’énergie, la boutique, les nombres d’exemple sur téléphone |

## Licences

| Quoi | Licence |
|---|---|
| Figtree (l’app) | SIL Open Font License 1.1, `assets/fonts/OFL-Figtree.txt` |
| Caprasimo (l’île) | SIL Open Font License 1.1, `modules/bream-island/game/fonts/OFL.txt` |
| Phosphor Icons (les signes) | MIT, texte dans `src/look/icons.ts` |
| jsQR 1.4.0 (lire une carte) | Apache 2.0, texte dans `modules/bream-island/game/jsqr.js` |
| les sons de l’île (freesound.org) | CC0 1.0, liste dans `modules/bream-island/game/sounds/SOURCES.txt` |
| Expo, React, React Native, React Native Web, react-native-svg, react-native-safe-area-context, react-native-health-connect | MIT |
| TypeScript | Apache 2.0 |

Les dessins ont été faits pour Bream.
