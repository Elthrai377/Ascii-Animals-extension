<div align="center">

<img src="icons/icon128.png" width="96" height="96" alt="ASCII Animals icon: a blue pixel butterfly" />

# ASCII Animals New Tab

**A calm, animated new tab page: eighteen pixel and ASCII animals in living scenery, behind a glass search bar.**

<img src="docs/screenshots/demo.gif" alt="Demo: several animals and what a click does for each" width="800" />

</div>

A fork of [ASCII Animals New Tab](https://github.com/Pawan-webdeveloper/Ascii-Animals-extension) by Pawan-webdeveloper, with redrawn animals, scenery and shared backgrounds. Also available as a [Linux screensaver](https://github.com/Elthrai377/ascii-animals-screensaver).

## Features

- **Eighteen animals**, each with its own setting on a black background, and its own reaction to a click
- **Shared backgrounds**: publish yours and use your friends'
- **Glass search bar** using your default search engine, and your **bookmarks bar**, editable in place
- **Two stock widgets** for any Euronext stock or ETF
- **Greeting and clock**, with colours that follow the time of day
- No tracking, no framework, no build step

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

Works in Chrome, Brave, Edge and other Chromium browsers.

1. Clone this repository, or download it with **Code › Download ZIP** and unzip it into a folder you will keep:
   ```bash
   git clone https://github.com/Elthrai377/Ascii-Animals-extension.git
   ```
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the folder that contains `manifest.json`.
4. Open a new tab. If Chrome asks, choose **Keep it**.

To update, run `git pull` (or replace the files), then click ↻ on the extension's card.

## Usage

Pick an animal from the menu at the top left, then click empty space:

| Animal | What a click does |
| --- | --- |
| Butterflies | Grows a flower; once it opens, butterflies come to rest on it |
| Koi | Drops food |
| Jellyfish | Sends out a ring of light that makes them glow |
| Dragonflies | Leaves a dewdrop on a blade of grass for them to inspect |
| Frogs | Releases a fly, caught with a flick of the tongue |
| Cranes | Gathers them into a V |
| Fish | Drops a hook; one fish bites and is pulled out of the water |
| Dragons | A dragon breathes fire; trees catch and the fire spreads until the river |
| Bats | Lowers a lantern they circle |
| Manta | Opens a swirl of glowing plankton |
| Axolotl | Drops a moss ball to push around |
| Hummingbird | Lowers a flower to drink from |
| Giant squid | It inks and flees, and the giant eye turns to look |
| Whale | It sings, and the other one answers |
| Phoenix | Sends up a bird of fire that makes it flare |
| Seahorse | Grows a coral to hold on to |
| Fireflies | Makes them flash together |
| Sea turtle | Blows a bubble to pop |

Press `/` to reach the search box: Chrome always gives the address bar the focus first.

### Bookmarks

Right-click a bookmark, a folder or the bar to open, edit, cut, copy, paste, delete or add bookmarks and folders. Drag items to reorder them or drop them into a folder; resting on a folder opens it. These are your browser's own bookmarks: changes apply everywhere. **Undo** (or `Ctrl+Z`) restores a deletion for ten seconds.

### Shared backgrounds

<img src="docs/screenshots/shared.png" alt="The gallery of shared backgrounds, with a preview, name and author for each" width="800" />

The **Shared** menu lists what everyone has published in the [common gallery](https://github.com/Elthrai377/ascii-animals-packs). Click a background to use it, and **Back to my animals** to return.

**Share mine** publishes the animal on screen, its scenery and its animations, never your settings. Enter a nickname, and the group key the first time (ask the gallery's owner). The same nickname and name replace the previous version.

Other people's backgrounds run in a sandbox, without access to the page, your bookmarks or the network.

To connect another fork, see [`CONNECT.md`](tools/packs/CONNECT.md). To host your own gallery, set your repository in `packs-host/pack-config.js` and create a [fine-grained token](https://github.com/settings/personal-access-tokens/new) limited to it, with *Contents: read and write*. That token is the group key: whoever has it can change the whole gallery.

### Settings

<img src="docs/screenshots/tweaks.png" alt="The Tweaks panel open over the koi pond" width="800" />

**Tweaks**, at the top right, covers the greeting, clock, bookmarks bar, stock widgets, random animal, movement and look. If the animation is slow, raise **Cell size** or lower **Density**.

A stock widget follows any product on Euronext: enter its code as shown in the address of its Euronext page, such as `FR0000133308-XPAR`.

## Permissions and privacy

| Permission | Use |
| --- | --- |
| `storage` | Saves your settings, synced by your browser |
| `search` | Searches with your default engine |
| `bookmarks`, `favicon` | Show and edit your bookmarks; nothing leaves the browser |
| `live.euronext.com` | Prices for the stock widgets |

The only other site contacted is GitHub, when you open, install or share a background. The group key stays on your computer and is sent only to GitHub.

## Development

Edit the files, click ↻ in `chrome://extensions` and open a new tab. Everything is in `newtab.html`, `newtab.css` and `newtab.js`; shared backgrounds are in `packs-host/` ([format](packs-host/SPEC.md)). Only `packs-host/exporter.js` is built: `npm install && npm run bundle` in `tools/packs`.

## License

[MIT](LICENSE). [Geist and Geist Mono](https://vercel.com/font) are © Vercel, under the [SIL Open Font License 1.1](fonts/OFL.txt).
