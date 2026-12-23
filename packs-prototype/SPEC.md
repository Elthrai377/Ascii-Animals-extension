# Format des packs — brouillon, version 1

Un pack est un dossier autonome : un animal, son décor et le code nécessaire pour les dessiner. Le format ne dit rien de la façon dont un fork est écrit ; il fixe seulement comment on démarre un pack et comment on lui parle.

## Fichiers

```
<id>/
  pack.json
  pack.js
  preview.webp   640×400
```

`id` : `auteur-animal`, en minuscules, chiffres et tirets.

```json
{
  "api": 1,
  "id": "remi-koi",
  "name": "Koi",
  "author": "Rémi",
  "version": "1.0.0",
  "license": "MIT",
  "entry": "pack.js",
  "preview": "preview.webp"
}
```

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

## Brancher un fork

1. Copier `host/` dans l'extension et charger `pack-host.js` juste après `newtab.js`.
2. Déclarer `pack-sandbox.html` dans `sandbox.pages` et la `content_security_policy.sandbox` du manifest (voir `tools/make-test-extension.mjs`).
3. Pour exporter, écrire un adaptateur sur le modèle de `tools/adapter-remi.js`.

Le lecteur met en pause le moteur existant en remplaçant les fonctions globales `frame`, `tap` et `showAnimal`. Un fork qui les a renommées, ou qui est passé aux modules, devra adapter ces quelques lignes.
