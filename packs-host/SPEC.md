# Format des fonds partagés, version 1

Un « pack » est un dossier autonome : un animal, son décor et le code nécessaire pour les dessiner. Le format ne dit rien de la façon dont un fork est écrit ; il fixe seulement comment on démarre un pack et comment on lui parle.

## Fichiers

Dans le dépôt de la galerie (`packs-host/pack-config.js` dit lequel) :

```
index.json               la liste affichée dans l'extension
packs/<id>/
  pack.json
  pack.js
  preview.webp
```

`id` : `pseudo-nom`, en minuscules, chiffres et tirets. Même pseudo et même nom : c'est le même fond, mis à jour. C'est le bouton « Share mine » qui écrit tout ça, en un seul commit au nom du pseudo.

`index.json` : `{ "api": 1, "packs": [{ "api", "id", "name", "author", "version", "updated", "sha256" }] }`. `sha256` est l'empreinte de `pack.js`, vérifiée à l'installation.

## `pack.js`

Un script classique, sans import, qui appelle `definePack` une fois :

```js
definePack({
  api: 1,
  id: "remi-koi",
  start(root, env) {
    // root : un élément plein écran, vide, à remplir (canvas, SVG…)
    // env  : { width, height, dpr, settings }
    return {
      frame(dt) {},             // obligatoire : une image, dt en secondes (0,05 au plus)
      tap(x, y) {},             // clic, en pixels CSS
      resize(width, height, dpr) {},
      settings(s) {},           // { density, speed, size }, 1 = normal
      stop() {},                // tout arrêter et vider root
    };
  },
});
```

## Règles

- C'est l'extension qui appelle `frame` : pas de `requestAnimationFrame` dans le pack.
- Pas de réseau, d'API Chrome, de stockage ni d'accès à la page : la sandbox les bloque.
- Une seule police est fournie : `Geist Mono`. Tout le reste est dans `pack.js`.
- Moins de 2 Mo, et moins de 11 ms par image. Au-delà, l'extension dessine une image sur deux ; un pack bloqué ou qui dépasse 40 ms pendant 5 s est coupé.
- `pack.js` reste lisible, non minifié : on doit pouvoir le relire avant de l'accepter.
- Pas de réglages personnels dans le pack.

## Navigateurs

Chrome et ses cousins, ou Firefox 154 et plus. Sans sandbox, l'extension refuse de lancer un pack et le dit.

## Brancher un fork

Voir `tools/packs/CONNECT.md`.
