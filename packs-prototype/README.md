# Prototype : partager un animal entre forks

Un animal de ce fork (les koi, avec leur décor) est exporté dans un fichier autonome, puis joué dans l'extension **d'origine**, celle d'où sont partis tous les forks. Rien ici n'est utilisé par l'extension principale.

## Essayer

1. `chrome://extensions` → mode développeur → **Charger l'extension non empaquetée** → dossier `packs-prototype/test-extension`.
2. Désactive l'autre version de l'extension : une seule peut occuper le nouvel onglet.
3. Ouvre un onglet et clique sur **Shared pack**, en bas à gauche.

## Contenu

| Dossier | Rôle |
|---|---|
| `SPEC.md` | le format, en brouillon |
| `packs/remi-koi/` | le pack exporté |
| `host/` | le lecteur, à ajouter à n'importe quel fork |
| `tools/` | l'exportateur et l'adaptateur de ce fork |
| `test-extension/` | extension d'origine + lecteur, générée par `tools/make-test-extension.mjs` |

## Refaire le pack

```bash
cd packs-prototype/tools
npm install
node export-pack.mjs --animal koi --id remi-koi --author "Rémi"
```

## Résultats (Chromium sans écran, 1440×900)

| Question | Réponse |
|---|---|
| Ça tourne dans l'extension d'origine ? | oui, sans modifier son `newtab.js` ; les 18 animaux de ce fork s'exportent et tournent |
| Poids | 73 Ko pour les koi, 73 à 89 Ko pour les autres |
| Fluidité | 1,7 à 7,4 ms de calcul par image selon l'animal |
| Ouverture d'un onglet | l'interface s'affiche aussi vite qu'avant (~0,13 s) ; le décor arrive ~0,2 s après, en fondu |
| Clavier | la barre de recherche marche normalement |
| Pack malveillant | pas d'accès aux API Chrome, à la page, au stockage ni au réseau |
| Pack qui plante ou boucle | retour automatique aux animaux d'origine |

## Pas encore testé

- Le fork d'un ami, qui aura besoin de son propre adaptateur (`tools/adapter-*.js`).
- Un usage quotidien dans un vrai Chrome.
