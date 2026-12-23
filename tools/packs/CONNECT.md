# Brancher un fork sur les fonds partagés

Ce guide s'adresse au Claude de la personne qui a son propre fork de l'extension ASCII Animals. But : ajouter un menu « Shared » (voir les fonds des autres, partager le sien) **sans toucher à ses animaux, à ses réglages ni à son apparence**. Ne rien reprendre d'autre de ce dépôt : ni ses animaux, ni ses menus, ni ses widgets. Un fond partagé ne contient qu'un animal, son décor et ses animations.

## 1. Lancer le script

Il faut Node 18 ou plus. Depuis une copie de ce dépôt, dans un autre dossier que le fork :

```
node tools/packs/connect.mjs <dossier de son extension>
```

Il copie `packs-host/`, ajoute une feuille de style et trois scripts après `newtab.js`, et déclare la sandbox dans le manifest. On peut le relancer pour mettre à jour ; il ne remplace jamais un `adapter.js` déjà présent.

## 2. Vérifier que le fork a gardé les noms d'origine

Rien à adapter si `newtab.js` est un script classique (pas `type="module"`) qui contient encore :

- pour afficher les fonds des autres : `frame(now)`, `tap(x, y)`, `showAnimal(id)` et `settings` ;
- pour partager les siens : `ANIMALS` (avec `id` et `label`), `current`, `step`, `render`, `resize`, `syncPopulation`, `clamp`, et les canvas `world` et `bokeh`.

Sinon, adapter au plus court :

- **Moteur renommé ou en module.** Le lecteur ne peut plus mettre les animaux en pause tout seul. Dans la boucle de dessin et dans le clic, ne rien faire tant que `window.asciiPacks?.current()` n'est pas `null` (mais continuer à demander l'image suivante). Quand la personne choisit un de ses animaux, appeler `asciiPacks.hide()`.
- **Partage.** Exposer `window.ANIMALS` et `window.current` (l'`id` de l'animal affiché, tenu à jour), puis adapter `packs-host/adapter.js` : `//#before` prépare les canvas, `//#after` démarre l'animal `PACK_ANIMAL` et renvoie `frame`, `tap`, `resize`, `settings`, `stop`. Si les animaux sont dans un autre fichier que `newtab.js`, le dire dans `engine` de `packs-host/pack-config.js`.
- **Animaux écrits tout autrement** (WebGL, plusieurs fichiers…). Afficher les fonds des autres marche quand même. Pour partager, écrire un `pack.js` à la main d'après `packs-host/SPEC.md`.
- **Réglages personnels** dans l'objet `DEFAULTS` (prénom, favoris…) : ajouter leur nom à la ligne `//#omit` de `adapter.js` pour qu'ils ne partent pas avec le fond.

Le menu « Shared » apparaît en bas à gauche. Pour le mettre ailleurs, par exemple dans la barre du haut à côté du choix d'animal, y placer un élément vide `<div data-packs-slot></div>`.

## 3. Firefox

Il faut Firefox 154 ou plus. Avec une version plus ancienne, l'extension continue de marcher, mais les fonds des autres affichent un message.

## 4. Tester

1. Recharger l'extension, ouvrir un nouvel onglet : tout doit être comme avant, avec le menu « Shared » en plus.
2. Ouvrir « Shared », choisir un fond, cliquer dedans, bouger les réglages, puis revenir à un de ses animaux.
3. Ouvrir « Share mine » : l'aperçu doit montrer son animal. S'arrêter là.

Ne pas partager à la place de la personne, et ne jamais demander ni écrire la clé du groupe : elle la tape elle-même dans l'extension.
