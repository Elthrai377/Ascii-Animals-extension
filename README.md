<div align="center">

<img src="icons/icon128.png" width="96" height="96" alt="ASCII Animals icon" />

# ASCII Animals New Tab

**A calm, animated new tab page for Chrome.**
Cute pixel and ASCII animals drift slowly behind a frosted-glass search bar. Grow a flower for the butterflies, feed the koi, toss a fly to the frogs, lower a lantern for the bats.

[![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![Version](https://img.shields.io/github/v/release/Pawan-webdeveloper/Ascii-Animals-extension?label=version&color=8b5cf6)](https://github.com/Pawan-webdeveloper/Ascii-Animals-extension/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-22c55e.svg)](LICENSE)
[![Vanilla JS](https://img.shields.io/badge/Vanilla-JavaScript-F7DF1E?logo=javascript&logoColor=black)](newtab.js)
[![No tracking](https://img.shields.io/badge/tracking-none-0ea5e9)](#privacy)

<img src="docs/screenshots/demo.gif" alt="Demo: the animals and what a click does for each" width="800" />

</div>

---

## Contents

- [Features](#features)
- [Gallery](#gallery)
- [Installation](#installation)
- [How to use](#how-to-use)
- [Tweaks (settings)](#tweaks-settings)
- [Permissions](#permissions)
- [Privacy](#privacy)
- [Project structure](#project-structure)
- [Development](#development)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [License](#license)

## Features

- 🦋 **Eighteen gentle animals** — butterflies, koi, jellyfish, dragonflies, frogs, cranes, little fish, dragons, bats, manta rays, axolotls, hummingbirds, giant squid, humpback whales, phoenixes, seahorses, fireflies and sea turtles: simple, slow and calm, drawn on a fine grid with a soft glow around them.
- 🌌 **OLED scenery** — a pure black background (OLED screens switch those pixels off) with a colourful, living setting for each animal: wild flowers against the last sun of a summer day, koi gliding under lily pads and red maple leaves, a glowing canyon where the whole swarm of jellyfish rises, daybreak on a marsh, giant lily trays in warm jungle rain, a vermilion sun over a white mountain, a coral wall with the midday sun raining through, a moonlit forest with fog in the treetops and a ring of standing stones, a gothic fortress under a blood moon, the open ocean under the bright window of the surface, a drowned temple in a single shaft of daylight, a cloud-forest waterfall with its rainbow, a colossal eye watching a lone diver, the Antarctic pack ice with penguins diving in, a sun breaking through burning clouds, a seagrass meadow in golden light, an ancient wood full of fireflies, and a sunlit lagoon seen through an arch of rock. Light is alive everywhere: sun rays, moonbeams, ripples and reflections.
- 🖱️ **One interaction per animal** — click empty space and each animal does something of its own (see the table below).
- 🔍 **Glass search bar** — search with your default search engine or type a web address and press Enter.
- 🔖 **Bookmarks bar** — a slim bookmarks bar across the top, with folders as drop-down menus (Chrome hides its own bar on custom new tab pages).
- 📈 **Market widgets** — two small glass cards in the bottom-left corner that follow stocks or ETFs listed on Euronext: the Amundi PEA Monde ETF (DCAM) and Orange (ORA, `FR0000133308-XPAR`, the product at `https://www.boursorama.com/cours/1rPORA/`). Each card has its own last price, today's move, intraday chart for 1D and 1M / 6M / 1Y / 2Y chart you can hover to read off the time or a day's price. Products without intraday data fall back to the day's range on 1D. Prices come from Euronext itself.
- 👋 **Greeting and clock** — a time-of-day greeting with your name, plus date and time (12 h or 24 h).
- 🎛️ **Tweaks panel** — adjust speed, density, direction, size, cell size, ASCII trails, foreground blur and more.
- 🌗 **Day and night** — colours shift with the hour, and switching animals dissolves one scene into the next through scrambling characters.
- 🎲 **Random animal mode** — a different animal on every new tab, never the same one twice in a row.
- ☁️ **Synced settings** — your choices follow you across Chrome on every device signed in to the same profile.
- ♿ **Accessible** — full keyboard navigation, and it slows down when your system's *reduce motion* setting is on.
- 🪶 **Lightweight** — plain HTML, CSS and JavaScript. No frameworks, no build step.

## Gallery

| Butterflies | Koi | Jellyfish |
| :---: | :---: | :---: |
| <img src="docs/screenshots/butterflies.png" alt="Butterflies over a meadow of wild flowers at sunset" width="280" /> | <img src="docs/screenshots/koi.png" alt="Koi swimming under lily pads and maple leaves, seen from above" width="280" /> | <img src="docs/screenshots/jellyfish.png" alt="Sea nettles and moon jellies rising out of a glowing canyon" width="280" /> |
| **Dragonflies** | **Frogs** | **Cranes** |
| <img src="docs/screenshots/dragonflies.png" alt="Dragonflies over a misty marsh at daybreak" width="280" /> | <img src="docs/screenshots/frogs.png" alt="Tree frogs and dart frogs among giant lily pads in the rain" width="280" /> | <img src="docs/screenshots/cranes.png" alt="Red-crowned cranes flying past a vermilion sun and a snowy mountain" width="280" /> |
| **Fish** | **Dragons** | **Bats** |
| <img src="docs/screenshots/fish.png" alt="Blue tangs, anthias, butterflyfish and fusiliers along a sunlit reef wall" width="280" /> | <img src="docs/screenshots/dragons.png" alt="A dragon breathing fire" width="280" /> | <img src="docs/screenshots/bats.png" alt="Black and crimson bats before a gothic fortress and a blood moon" width="280" /> |
| **Manta** | **Axolotl** | **Hummingbird** |
| <img src="docs/screenshots/manta.png" alt="Manta rays under the bright window of the surface" width="280" /> | <img src="docs/screenshots/axolotl.png" alt="Axolotls in the shaft of light of a drowned temple" width="280" /> | <img src="docs/screenshots/hummingbird.png" alt="Hummingbirds in front of a jungle waterfall and a rainbow" width="280" /> |
| **Giant squid** | **Whale** | **Phoenix** |
| <img src="docs/screenshots/squid.png" alt="A colossal eye staring at a diver with a lamp" width="280" /> | <img src="docs/screenshots/whale.png" alt="Humpback whales swimming under the polar ice" width="280" /> | <img src="docs/screenshots/phoenix.png" alt="A great phoenix with spread wings in front of the sun" width="280" /> |
| **Seahorse** | **Fireflies** | **Sea turtle** |
| <img src="docs/screenshots/seahorse.png" alt="Seahorses in a seagrass meadow lit by low golden sun" width="280" /> | <img src="docs/screenshots/fireflies.png" alt="Fireflies lighting up an ancient forest by moonlight" width="280" /> | <img src="docs/screenshots/turtle.png" alt="Sea turtles gliding through a sunlit rock arch" width="280" /> |

## Installation

The extension isn't on the Chrome Web Store yet, so you install it in **Developer mode**. It takes about a minute.

### Option 1: Download the ZIP (easiest)

1. Go to the [**latest release**](https://github.com/Pawan-webdeveloper/Ascii-Animals-extension/releases/latest) and download `ascii-animals-extension-vX.Y.Z.zip`.
2. Unzip it into a folder you'll keep (for example `Documents/ascii-animals`).
   > ⚠️ Chrome loads the extension from that folder every time, so don't delete or move it afterwards.
3. Open **`chrome://extensions`** in Chrome.
4. Turn on **Developer mode** (toggle in the top-right corner).
5. Click **Load unpacked** and select the unzipped folder (the one that contains `manifest.json`).
6. Open a new tab. 🎉
   If Chrome asks *"Change back to Google?"* or whether to keep the new tab page, choose **Keep it**.

### Option 2: Clone with Git

```bash
git clone https://github.com/Pawan-webdeveloper/Ascii-Animals-extension.git
```

Then follow steps 3–6 above and select the cloned `Ascii-Animals-extension` folder.

### Other Chromium browsers

It also works in **Microsoft Edge** (`edge://extensions`), **Brave** (`brave://extensions`), **Opera**, **Vivaldi** and **Arc**. The steps are the same: enable Developer mode, then *Load unpacked*.

### Updating

- **ZIP install:** download the new release, replace the files in your folder, then click the ↻ reload icon on the extension's card in `chrome://extensions`.
- **Git install:** run `git pull` in the folder, then click ↻ reload.

### Uninstalling

Open `chrome://extensions` and click **Remove** on *ASCII Animals New Tab*. Your normal new tab page comes back straight away.

## How to use

### Choosing an animal

Pick an animal from the menu at the top left of the page:

| Animal | What a click does |
| --- | --- |
| 🦋 Butterflies | A flower grows up from the bottom of the screen to where you clicked: the stem rises, its leaves unfold, then the bloom opens. Only then do one to three butterflies set off to rest on it. |
| 🐟 Koi | Drops food pellets. Koi swim over, gather and eat, with a little bubble at each bite. |
| 🪼 Jellyfish | A ring of light spreads through the water. Each jellyfish it touches lights up and pulses, then glows on softly. |
| 🪰 Dragonflies | A blade of grass grows and a dewdrop glints at its tip where you click. The nearest dragonflies come and hover round it, looking, then dart away. |
| 🐸 Frogs | A fly buzzes about where you click. The nearest frog swims up and catches it with its tongue, then a heart pops up. |
| 🕊️ Cranes | The nearest crane takes the lead and the others fall in behind it in a V, their wingbeats rippling down the line. |
| 🐟 Fish | A fishing hook drops in on a line from the top of the screen. A fish swims up, sniffs the worm (?), bites, and gets yanked straight up and off the screen, flailing (!). The rest of the school bolts; a new fish swims in a little later. |
| 🐉 Dragons | Dragons with bat-like wings (arm, thumb claw, four long fingers, scalloped membrane) glide calmly over a dark forest seen from above. Click a tree and a well-placed dragon lines up, then breathes fire on it (one dragon at a time): the crown catches, and the fire spreads from tree to tree, with flames, embers and smoke, until the river stops it. The burnt trees slowly grow green again. Click elsewhere and the dragon simply breathes fire there; the fire never reaches another dragon. |
| 🦇 Bats | A wrought-iron lantern is let down on its chain, a blood-red flame inside. The black bats nearby, with crimson wings, wheel round it, then fly off when it fades. |
| 🌊 Manta | A small galaxy of glowing plankton opens in the water, its arms turning. Nearby manta rays curve smoothly around it, lighting up their wing edges and leaving sparkling wakes. |
| 🌸 Axolotl | A glowing marimo moss ball settles gently with rising bubbles. The nearest axolotl paddles over, boops it with its snout so it rolls away, flares its feathery gills bright and pops a heart. |
| 🌺 Hummingbird | A vine comes down from the top of the screen and a trumpet flower opens at its end. The moment it blooms, up to four hummingbirds rush over: two drink at once while the others hover behind for their turn, then each pops a heart and darts away. |
| 🦑 Giant squid | The nearest squid blasts a cloud of ink and jets off. The colossal eye turns to the spot at once, its pupil shrinking to a pinprick; the diver's lamp falters and swings round, and the arms begin to rise. |
| 🐋 Whale | The nearest humpback sings: rings of light spread through the water and a burst of bubbles races up to the ice. The other whale lights up and answers when the song reaches it. |
| 🔥 Phoenix | A spark becomes a little bird of fire that climbs to the great phoenix and is taken in. Its wings open wide, the sun flares over the clouds and burning feathers fall. |
| 🪸 Seahorse | A glowing branching coral sprouts. The nearest seahorse drifts over, curls its prehensile tail around it, and pops a heart. |
| ✨ Fireflies | A golden chime wave spreads across the clearing, drawing nearby fireflies into a slow swirl and synchronizing the swarm to flash brightly in unison. |
| 🐢 Sea turtle | A giant iridescent bubble bobs upward. The nearest sea turtle swims over and boops it with its snout, popping it into sparkling droplets and a heart. |

You can also use the arrow keys, `Home` and `End` while the animal menu is open.

### Sharing backgrounds with friends

The **Shared** menu, next to the animal menu, lists what everyone has published: click a background to use it, and *Back to my animals* to return. It also has:

- **Open the gallery**: the same list with large previews and a filter per person. You can remove your own backgrounds there.
- **Share mine**: publishes the animal on screen. Type a nickname, and the *group key* the first time. Sharing under the same nickname **and** the same name replaces the previous one; a new name adds another.

Backgrounds live in a public GitHub repository, set in `packs-host/pack-config.js`. Reading it needs no account. The group key is a [fine-grained GitHub token](https://github.com/settings/personal-access-tokens/new) made by whoever owns that repository: give it access to **that repository only**, with **Contents: read and write**. Anyone who has the key can change or delete anything in that gallery, so only pass it on privately; the history stays on GitHub and the key can be revoked at any time.

Someone else's background runs in a sandbox: it can't see your bookmarks, your settings or the page, and it has no network access. It needs Chrome (or another Chromium browser) or Firefox 154 and later.

To plug another fork into the same gallery, see [`tools/packs/CONNECT.md`](tools/packs/CONNECT.md). The format is described in [`packs-host/SPEC.md`](packs-host/SPEC.md).

### Searching

- Press **`/`** to jump into the search box (or just click it).
- Type a search and press **Enter** — it uses your browser's default search engine.
- Type a web address like `github.com` or `localhost:3000` and press **Enter** to go straight there.

> 💡 Chrome always puts the cursor in the address bar when you open a new tab, and extensions aren't allowed to take that focus away. Click the page or press `/` once it has focus.

### Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `/` | Focus the search box |
| `Enter` | Search / open the typed address |
| `Esc` | Close the Tweaks panel or the animal menu |
| `↑` `↓` `Home` `End` | Move between animals in the open animal menu (top-left) |

## Tweaks (settings)

Click **Tweaks** in the top-right corner to open the settings panel. Changes apply instantly and are saved with Chrome sync. **Reset** restores the defaults.

| Section | Setting | What it does |
| --- | --- | --- |
| **You** | Your name | Adds your name to the greeting ("Good morning, Sam"). |
| | 24-hour clock | Switches the clock between `1:40 PM` and `13:40`. |
| | Show bookmarks bar | Shows or hides the bookmarks bar at the top of the page. |
| **Market** | Show market widget | Shows or hides the stock / ETF card in the bottom-left corner. |
| | Euronext code | The ISIN and market of the product to follow, as in its Euronext page address: `FR001400U5Q4-XPAR` is the Amundi PEA Monde ETF (DCAM) on Euronext Paris. |
| | Label | The name shown on the card. Text before a `·` is shown in bold, for example `DCAM · Amundi PEA Monde`. |
| **Orange market** | Show Orange widget | Shows or hides the second stock card, independently of the first one. |
| | Orange Euronext code | The ISIN and market of the Orange share, `FR0000133308-XPAR` (ORA on Euronext Paris, also identified as `1rPORA` on Boursorama). |
| | Orange label | The name shown on the second card, `ORA · ORANGE` by default. |
| **New tab** | Random animal each new tab | Picks a different animal on every new tab, never the same twice in a row. Turn it off to go back to your own pick. |
| **Interaction** | Tap reach | How far a click reaches (how far koi notice food, how far the fish burst away). |
| | Startle strength | How strongly animals react when they are startled. |
| **Movement** | Density | How many animals are on screen. |
| | Speed | How fast they move. |
| | Direction | The main direction of travel (remembered per animal). |
| | Spread | How much individual animals stray from that direction (remembered per animal). |
| | Sway | How much they wobble and drift as they go. |
| **Look** | Size | How big the animals are. |
| | Depth | How much near and far animals differ in size and brightness. |
| | Cell size | The size of each pixel / ASCII cell. Smaller cells show finer details (6 px by default); the animals keep their size. |
| | ASCII trails | Leaves fading ASCII characters behind moving animals. |
| | Foreground blur | Adds large, out-of-focus animals in front for a depth-of-field effect (dragons have no blurred animals). |
| | Scenery | Draws each animal's setting behind it. |
| | Colours follow the time of day | Tints the animals and scenery for dawn, day, dusk and night (stars and fireflies come out after dark). The background stays black. |

## Permissions

The extension asks for as little as possible:

| Permission | Why it's needed |
| --- | --- |
| `chrome_url_overrides.newtab` | Replaces the new tab page with this one. |
| `storage` | Saves your Tweaks settings and syncs them across your devices. |
| `search` | Sends searches to **your** default search engine instead of a hard-coded one. |
| `favicon` | Shows the little icons next to your bookmarks. |
| `bookmarks` | Reads your bookmarks to draw the bookmarks bar. |
| `https://live.euronext.com/*` | Fetches the daily price history and intraday charts for the market widgets. |

## Privacy

- **No tracking, no analytics, no ads.**
- **Network requests go only to Euronext and GitHub:** the market widgets ask Euronext for the daily price history and intraday charts of the products you chose, at most every 10 minutes while a new tab is open, without cookies. Turn the widgets off in Tweaks to stop them. The fonts and all code ship inside the extension.
- GitHub is contacted only when you open the shared backgrounds, install one or share yours. Sharing publishes the animal's code, a preview and your nickname, nothing else. The group key stays in this browser and is only ever sent to GitHub.
- Settings are stored with `chrome.storage.sync`, which lives in your own Google account. Nothing is sent anywhere else.
- Your bookmarks are read locally to draw the bookmarks bar and never leave your browser.

## Project structure

```
Ascii-Animals-extension/
├── manifest.json       # Extension manifest (Manifest V3)
├── newtab.html         # The new tab page markup
├── newtab.css          # Glass UI, layout and theming
├── newtab.js           # Animals, rendering, interaction, settings
├── packs-host/         # Shared backgrounds: gallery, sandbox, format (SPEC.md)
├── tools/packs/        # Plugs other forks into the gallery, builds the exporter
├── icons/              # Toolbar and store icons (16, 32, 48, 128 px)
├── fonts/              # Geist and Geist Mono (SIL Open Font License)
└── docs/screenshots/   # Images used in this README
```

### How it works

- Each animal is drawn procedurally onto a grid of cells on a `<canvas>`. Every cell is either a solid pixel or an ASCII character, which gives the mixed pixel / text look.
- Everything in the scenery that never moves is painted once and then copied every frame; only what sways, drifts or twinkles is drawn live.
- A second canvas holds the blurred foreground animals (the *Foreground blur* option).
- The frosted-glass surfaces use `backdrop-filter` plus an SVG displacement filter to bend what's behind them.
- Animation runs on `requestAnimationFrame` with frame-rate-independent movement, and respects `prefers-reduced-motion`.

## Development

There's no build step (except `packs-host/exporter.js`: `npm install && npm run bundle` in `tools/packs`). Edit the files and reload:

1. Load the folder with **Load unpacked** (see [Installation](#installation)).
2. Make your changes to `newtab.html`, `newtab.css` or `newtab.js`.
3. Click ↻ **reload** on the extension's card in `chrome://extensions`, then open a new tab.

You can also open `newtab.html` directly in a browser for quick UI work. Chrome-only features (bookmarks, default search engine, synced settings) are skipped and settings fall back to `localStorage`.

**Adding a new animal:** add an entry to the `ANIMALS` array in `newtab.js` with an `id`, `label`, colour palette, default `direction`/`spread` and its draw and behaviour functions. It shows up in the animal menu automatically.

## Troubleshooting

<details>
<summary><b>My new tab still shows Google / the old page</b></summary>

Make sure the extension is turned on in `chrome://extensions`. Only one extension can control the new tab page at a time, so disable any other new-tab extension. If Chrome showed a "Change back?" prompt, choose **Keep it**.
</details>

<details>
<summary><b>"Manifest file is missing or unreadable"</b></summary>

You selected the wrong folder. Pick the folder that directly contains `manifest.json`, not its parent folder or the ZIP file itself.
</details>

<details>
<summary><b>The extension disappeared after I restarted Chrome / moved the folder</b></summary>

Unpacked extensions load from their folder on disk. If you moved, renamed or deleted it, load it again from its new location.
</details>

<details>
<summary><b>The search box isn't focused when I open a new tab</b></summary>

That's a Chrome restriction: the address bar always gets focus first. Press `/` or click the search box.
</details>

<details>
<summary><b>Animations feel slow or choppy</b></summary>

Open **Tweaks** and lower *Density*, turn off *Foreground blur*, or raise *Cell size*. If your system has *Reduce motion* turned on, animals deliberately move slower.
</details>

## Contributing

Ideas, bug reports and pull requests are welcome!

1. Fork the repository and create a branch: `git checkout -b my-feature`
2. Make your changes and test them with **Load unpacked**.
3. Commit, push and open a pull request describing what you changed (screenshots help!).

Found a bug or have an idea for a new animal? [Open an issue](https://github.com/Pawan-webdeveloper/Ascii-Animals-extension/issues).

## License

The code is released under the [MIT License](LICENSE).

The bundled fonts, [Geist and Geist Mono](https://vercel.com/font), are © Vercel and licensed under the SIL Open Font License 1.1 — see [`fonts/OFL.txt`](fonts/OFL.txt).

---

<div align="center">

If you enjoy it, consider giving the repo a ⭐ — it helps others find it!

</div>
