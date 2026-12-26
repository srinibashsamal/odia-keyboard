# Odia Keyboard · ଓଡ଼ିଆ ଅନଲାଇନ୍ କୀବୋର୍ଡ

[![Live demo](https://img.shields.io/badge/demo-live-brightgreen.svg)](https://srinibashsamal.github.io/odia-keyboard/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
![HTML5](https://img.shields.io/badge/HTML5-E34F26.svg)
![CSS3](https://img.shields.io/badge/CSS3-1572B6.svg)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E.svg)
![PWA](https://img.shields.io/badge/PWA-offline_ready-5A0FC8.svg)
![Dependencies](https://img.shields.io/badge/dependencies-none-success.svg)
![Unicode](https://img.shields.io/badge/Unicode-Odia-blue.svg)

A browser-based **Unicode Odia text editor and virtual keyboard** with optional Roman-to-Odia phonetic typing (Odilish). Write, edit and export Odia text without configuring a system-level Odia keyboard.

Built with plain HTML, CSS and JavaScript. No frameworks, package installation or build step required.

**Live demo:** <https://srinibashsamal.github.io/odia-keyboard/>

## Features

### Writing and editing

- Full Odia Unicode character set (vowels, matras, consonants, signs, numbers, punctuation).
- Common conjuncts (ଯୁକ୍ତାକ୍ଷର) as one-tap keys, plus a searchable conjunct reference with example words.
- Virtual keyboard with tabs, collapsible sections, Latin hints, ZWJ and ZWNJ controls.
- Line numbers, undo/redo, text statistics, local autosave and focus mode.
- Import and export `.txt` files, copy, cut, paste, print and share (where supported).
- Light, dark and system themes.
- Rule-based text formatter (toolbar Format button): cleans spacing around punctuation, brackets and quotes, normalizes Unicode (NFC), writes every ba-phala with ବ (ସ୍ୱ → ସ୍ବ; a standalone ୱ is kept), joins case endings typed as separate words (ରାମ ଙ୍କର → ରାମଙ୍କର, ଗାଈ ର → ଗାଈର) and optionally writes medial ଡ / ଢ as ଡ଼ / ଢ଼. URLs, e-mail addresses and code in backticks are left untouched.

### Preferences

Open **Preferences** from the toolbar to adjust:

- Font size
- English font and Odia font (applied to the whole interface)
- Line spacing: Default, Compact, Normal or Comfortable
- Composition preview on or off
- Desktop layout: Stacked or Side by side
- Keyboard hints: Latin or the selected phonetic scheme
- Favorites and recent characters panel on or off
- Download metadata (export header and statistics footer) on or off
- Text formatting: switch each formatter rule on or off, edit the case endings to join (default: ର, କୁ, ଙ୍କ, ଙ୍କୁ, ଙ୍କର, ରେ) and add words in which ଡ / ଢ must stay unchanged
- Gap before । ॥ in the editor (on by default): display only, so । is not mistaken for ା; the text, copies and exports are unchanged

Preferences are saved in the browser and can be restored with **Reset preferences**. Fonts depend on browser and device availability.

### Phonetic typing

- Optional Roman-to-Odia conversion in real time.
- Two schemes: **ITRANS** (standard ITRANS conventions, default) and **Odia-style** (casual spelling).
- Live composition preview and an in-app reference guide.
- Press Escape while composing to revert the current word to Roman text.
- Normal physical keyboard input when phonetic mode is disabled.

### Layout, mobile and offline use

- Responsive layout for phones, tablets and desktop screens.
- Toolbar adapts to the available width and moves secondary tools into a **More** menu.
- Side-by-side layout on wide screens, with the editor pinned and the keyboard scrolling separately.
- Larger touch targets, collapsible statistics and a sticky key row on mobile.
- Progressive Web App ([PWA](https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps/)) with offline support after the initial assets have been cached, on supported browsers.
- Installable with regular and maskable icons; when a new version is deployed, a centred update prompt saves your text before reloading.

## Quick start

1. Open the [live application](https://srinibashsamal.github.io/odia-keyboard/).
2. Click or tap the editor and use the virtual keyboard, or enable phonetic mode to type using Roman letters.
3. Use the toolbar to edit, copy or export your text. On narrower screens, open **More** for additional tools and **Preferences**.

### Run locally

Download or clone the repository, keeping the directory structure intact. Open `index.html` for basic functionality, or serve the project through a local HTTP server for a more complete experience.

If Python is already installed, you can optionally run the following command from the project directory:

```bash
python -m http.server 8000
```

Open <http://localhost:8000> in your browser. Python is only an optional development convenience, not an application dependency.

Service workers require a secure context (HTTPS or localhost). Opening the file directly does not enable full PWA functionality.

The deploy workflow stamps the commit SHA (`APP_VERSION`, service worker cache name) and the deploy date (`BUILD_DATE`, in IST) into the files. Local runs show `v.dev` and no last-updated date.

### Run the tests

The phonetic engine and the formatter have no DOM dependencies, so they are tested with Node's built-in test runner (Node 18 or later, no packages to install):

```bash
node --test "tests/*.test.cjs"
```

The same command runs on GitHub Actions for every push to `main` and every pull request.

## Phonetic examples

Enable phonetic mode using the toolbar or <kbd>Alt</kbd> + <kbd>P</kbd>. Most mappings are shared by both schemes:

| Roman      | Odia   |
| ---------- | ------ |
| `yaahaa`   | ଯାହା   |
| `kathaa`   | କଥା    |
| `oRiaa`    | ଓଡ଼ିଆ  |
| `aNGgaara` | ଅଙ୍ଗାର |
| `bhaaShaa` | ଭାଷା   |
| `swaagat`  | ସ୍ବାଗତ |
| `Ajnaa`    | ଆଜ୍ଞା  |
| `sakaaLa`  | ସକାଳ   |
| `kRRiShNa` | କୃଷ୍ଣ  |

### Scheme differences

| Input              | Odia-style     | ITRANS           |
| ------------------ | -------------- | ---------------- |
| `oo`               | ୋ (`koo` → କୋ) | ୂ (`koo` → କୂ)   |
| `v`                | ବ              | ୱ                |
| ୃ (vocalic r sign) | `RRi`, `Ri^`   | `RRi`, `R^i`     |
| Halanta ୍          | `_`            | `.h`             |
| ଡ଼                 | `R`            | `R` , `.D`       |
| ଢ଼                 | `Rh`           | `Rh`, `.Dh`      |
| ଷ                  | `Sh`, `S`      | `Sh`, `S`, `shh` |
| ଂ (anusvara)       | `M`            | `M`, `.n`        |

A ୱ or ଵ after a consonant is always written as ba-phala with ବ (`sw` → ସ୍ବ), in both schemes. Mappings are case-sensitive. Refer to the in-app phonetic guide for the full list for each scheme.

## Keyboard shortcuts

| Shortcut                                                                           | Action                          |
| ---------------------------------------------------------------------------------- | ------------------------------- |
| <kbd>Alt</kbd> + <kbd>P</kbd>                                                      | Toggle phonetic mode            |
| <kbd>Esc</kbd> (while composing)                                                   | Revert current word to Roman    |
| <kbd>Alt</kbd> + <kbd>L</kbd>                                                      | Toggle line numbers             |
| <kbd>Alt</kbd> + <kbd>K</kbd>                                                      | Show or hide virtual keyboard   |
| <kbd>Ctrl</kbd> + <kbd>Z</kbd>                                                     | Undo                            |
| <kbd>Ctrl</kbd> + <kbd>Y</kbd> / <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Z</kbd> | Redo                            |
| <kbd>Ctrl</kbd> + <kbd>S</kbd>                                                     | Export .txt                     |
| <kbd>Ctrl</kbd> + <kbd>O</kbd>                                                     | Import .txt                     |
| <kbd>Esc</kbd>                                                                     | Exit focus mode or close dialog |

## Keyboard hints and recent characters

Editor preferences offer Latin hints (default) or hints following the selected phonetic scheme, and a toggle for the favorites and recent panel. The collapsible panel stores up to 12 recent and up to 100 pinned (favorite) Odia entries locally. Statistics count Unicode code points, Odia Unicode letters, words, logical lines and approximate conjunct links. TXT exports are encoded in UTF-8 with BOM and, when download metadata is enabled, include a header and a statistics footer; unmodified exports can be imported back without the metadata.

## Project structure

```text
odia-keyboard/
├── index.html            Main page
├── styles/
│   ├── base.css          Themes, shared styles and responsive layout
│   ├── editor.css        Toolbar, editor, phonetic UI, status bar and preferences
│   ├── keyboard.css      Virtual keyboard and conjunct reference
│   └── print.css         Print styles
├── scripts/
│   ├── app.js            Toolbar actions, theme, import/export and shortcuts
│   ├── app-init.js       Startup, responsive toolbar, preferences and PWA
│   ├── editor.js         Editing, history, statistics and local storage
│   ├── keyboard.js       Keyboard rendering and conjunct search
│   ├── phonetic.js       Roman-to-Odia conversion engine and schemes
│   ├── phonetic-mode.js  Phonetic UI integration
│   ├── formatter.js      Rule-based Odia text formatter (no DOM, usable from Node)
│   └── data.js           Character groups and conjunct tables
├── assets/
│   ├── favicon.svg               Application icon (SVG)
│   ├── icon-192.png, icon-512.png
│   │                             Install icons
│   ├── icon-maskable-192.png, icon-maskable-512.png
│   │                             Maskable install icons (Android adaptive shapes)
│   ├── apple-touch-icon.png      Home-screen icon for iOS
│   ├── og-image.png              Social preview image
│   └── keyboard-light-ss.png, keyboard-dark-ss.png
│                                 Screenshots shown in the install dialog
├── tests/                Node unit tests for phonetic.js, formatter.js and data.js
├── .github/workflows/    Deploy (static.yml) and test (tests.yml) workflows
├── manifest.json         PWA manifest
└── sw.js                 Service worker and offline cache
```

## Privacy and offline behaviour

Typing and transliteration are processed locally in the browser. No remote transliteration API or application backend is required. Autosave keeps text and preferences in browser-local storage; clearing site data may remove them. Export important documents to keep a separate copy.

The application loads fonts from Google Fonts, and the hosting provider may process normal website requests. The version and last-updated date are written into the files at deploy time, so they also show offline. Sharing text is a user-initiated action. Offline availability depends on browser support and successful caching; externally hosted fonts may not always be available offline.

## Why I built this

Many people do not have Odia language or keyboard support set up on their devices. Typing in Odia can be particularly difficult when the language is not readily available, and not everyone wants to install software or configure an entire system just to write in Odia occasionally.

That is what inspired me to build this keyboard. The idea is simple: make Odia typing accessible directly from the browser, without requiring installation or system-level configuration. Keeping the application lightweight and processing text locally are equally important parts of that goal.

## Contributing

Suggestions, bug reports and contributions are welcome, especially those related to Odia Unicode, phonetic mappings, accessibility and mobile usability. Please include your browser, device and a reproducible example when reporting an issue. Keep changes compatible with the existing HTML, CSS and JavaScript architecture.

## License

MIT © Srinibash Samal
