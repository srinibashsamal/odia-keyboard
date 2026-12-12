# Odia Keyboard · ଓଡ଼ିଆ ଅନଲାଇନ୍ କୀବୋର୍ଡ

[![Live demo](https://img.shields.io/badge/Live-Demo-blue)](https://srinibashsamal.github.io/odia-keyboard/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](https://opensource.org/licenses/MIT)
![HTML5](https://img.shields.io/badge/HTML5-E34F26.svg)
![CSS3](https://img.shields.io/badge/CSS3-1572B6.svg)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E.svg)
![PWA](https://img.shields.io/badge/PWA-offline_ready-5A0FC8.svg)
![Dependencies](https://img.shields.io/badge/dependencies-none-success.svg)
![Unicode](https://img.shields.io/badge/Unicode-Odia-blue.svg)

A browser-based **Unicode Odia text editor and virtual keyboard** with optional Roman-to-Odia phonetic typing (Odilish). Write, edit and download Odia text without configuring a system-level Odia keyboard.

Built with plain HTML, CSS and vanilla JavaScript. No frameworks, package installation or build step required.

**Live demo:** https://srinibashsamal.github.io/odia-keyboard/

## Features

### Writing and editing

- Full Odia Unicode character set (vowels, matras, consonants, signs, numbers, punctuation)
- Common conjuncts (ଯୁକ୍ତାକ୍ଷର) as one-tap keys + detailed reference dialog
- Virtual keyboard with tabs, collapsible sections, Latin hints, ZWJ and ZWNJ controls.
- Searchable conjunct reference with character combinations and example words.
- Line numbers, undo/redo, text statistics, local autosave and focus mode.
- Open and download `.txt` files, copy, cut, paste, print and share (where supported).
- Light, dark and system themes.

### Phonetic typing

- Optional `Roman-to-Odia` conversion in real time.
- Two schemes: `Odia-style` and `ITRANS-style`.
- Live composition preview and a reference guide.
- Press `Escape` while composing to revert the current word to Roman text.
- Normal physical keyboard input when phonetic mode is disabled.

### Mobile and offline use

- Responsive layout for phones, tablets and desktop screens.
- Compact mobile toolbar with a **More** menu for secondary actions.
- Sticky mobile editing controls and larger toolbar touch targets.
- Improved secondary text contrast in both themes.
- Progressive Web App ([PWA](https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps/)) with offline support after the initial assets have been successfully cached, on supported browsers.

## Quick start

1. Open the [live application](https://srinibashsamal.github.io/odia-keyboard/).
2. Click or tap the editor and use the virtual keyboard, or enable phonetic mode to type using Roman letters.
3. Use the toolbar to edit, copy or download your text.

On smaller screens, open **More** to access additional editing and display controls, including font size adjustment.

### Run locally

Download or clone the repository, keeping the directory structure intact. Open `index.html` for basic functionality, or serve the project through a local HTTP server for a more complete experience.

If Python is already installed, you can optionally run the following command from the project directory:

```bash
python -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000) in your browser. Python is only an optional development convenience, not an application dependency.

Service workers require a secure context (HTTPS or localhost). Opening the file directly does not enable full PWA functionality.

## Phonetic examples

Enable phonetic mode using the toolbar or `Alt + P`. The following examples use Odia-style mappings.

| Roman      | Odia   |
| ---------- | ------ |
| `yaahaa`   | ଯାହା   |
| `kathaa`   | କଥା    |
| `oRiaa`    | ଓଡ଼ିଆ  |
| `aNGgaara` | ଅଙ୍ଗାର |
| `bhaaShaa` | ଭାଷା   |
| `swaagat`  | ସ୍ୱାଗତ |
| `Ajnaa`    | ଆଜ୍ଞା  |
| `sakaaLa`  | ସକାଳ   |

Mappings are scheme-specific and may be case-sensitive. Refer to the in-app phonetic guide for available combinations.

## Keyboard shortcuts

| Shortcut                        | Action                          |
| ------------------------------- | ------------------------------- |
| `Alt + P`                       | Toggle phonetic mode            |
| `Esc` (while composing)         | Revert current word to Roman    |
| `Alt + L`                       | Toggle line numbers             |
| `Alt + K`                       | Show or hide virtual keyboard   |
| `Ctrl + Z`                      | Undo                            |
| `Ctrl + Y` / `Ctrl + Shift + Z` | Redo                            |
| `Ctrl + S`                      | Download `.txt`                 |
| `Ctrl + O`                      | Open `.txt`                     |
| `Esc`                           | Exit focus mode or close dialog |

## Project structure

```text
odia-keyboard/
├── index.html            Main page
├── styles/
│   ├── base.css          Themes, shared styles and responsive layout
│   ├── editor.css        Toolbar, editor, phonetic UI and status bar
│   ├── keyboard.css      Virtual keyboard and conjunct reference
│   └── print.css        Print styles
├── scripts/
│   ├── app.js            Toolbar, theme, import/export and shortcuts
│   ├── editor.js         Editing, history, statistics and local storage
│   ├── keyboard.js       Keyboard rendering and conjunct search
│   ├── phonetic.js       Roman-to-Odia conversion engine
│   ├── phonetic-mode.js  Phonetic UI integration
│   └── data.js           Character groups and conjunct tables
├── assets/
│   └── favicon.svg       Application icon
├── manifest.json         PWA manifest
└── sw.js                 Service worker and offline cache
```

## Privacy and offline behaviour

Typing and transliteration are processed locally in the browser. No remote transliteration API or application backend is required. Autosave keeps text in browser-local storage; clearing site data may remove saved text and preferences. Download important documents to keep a separate copy.

The application may load fonts from external sources, and the hosting provider may process normal website requests. Sharing text is a user-initiated action. Offline availability depends on browser support and successful caching; externally hosted fonts may not always be available offline.

## Why I built this

Many people do not have Odia language or keyboard support set up on their devices. Typing in Odia can be particularly difficult when the language is not readily available, and not everyone wants to install software or configure an entire system just to write in Odia occasionally.

That is what inspired me to build this keyboard. The idea is simple: make Odia typing accessible directly from the browser, without requiring installation or system-level configuration. Keeping the application lightweight and processing text locally are equally important parts of that goal.

## Contributing

Suggestions, bug reports and contributions are welcome, especially those related to Odia Unicode, phonetic mappings, accessibility and mobile usability. Please include your browser, device and a reproducible example when reporting an issue. Keep changes compatible with the existing HTML, CSS and vanilla JavaScript architecture.

## License

MIT © Srinibash Samal
