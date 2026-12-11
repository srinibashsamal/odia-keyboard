# Odia Keyboard · ଓଡ଼ିଆ ଅନଲାଇନ୍ କୀବୋର୍ଡ

[![Live Demo](https://img.shields.io/badge/demo-online-green.svg)](https://srinibashsamal.github.io/odia-keyboard/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
![HTML5](https://img.shields.io/badge/HTML5-E34F26.svg)
![CSS3](https://img.shields.io/badge/CSS3-1572B6.svg)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E.svg)
![PWA](https://img.shields.io/badge/PWA-offline_ready-5A0FC8.svg)
![Dependencies: none](https://img.shields.io/badge/dependencies-none-success.svg)
![Unicode: Odia](https://img.shields.io/badge/Unicode-Odia-blue.svg)

Browser-based **Odia (ଓଡ଼ିଆ) Unicode virtual keyboard** with a phonetic Roman-to-Odia mode (“Odilish”).

Built with plain HTML, CSS and vanilla JavaScript — **no frameworks, no build step, no dependencies**.

**Live demo:** https://srinibashsamal.github.io/odia-keyboard/

## Features

- Full Odia Unicode character set (vowels, matras, consonants, signs, numbers, punctuation)
- Common conjuncts (ଯୁକ୍ତାକ୍ଷର) as one-tap keys + detailed reference dialog
- **Phonetic mode** – type Roman letters and get Odia in real time
  - Two schemes: _Odia-style_ and _ITRANS_
  - Live composition preview
  - Esc reverts the current word to Roman
- Virtual keyboard with tabs, collapsible sections, Latin hints
- Editor with undo/redo, line numbers, local auto-save, focus mode
- Dark / light / system theme
- Download / open `.txt`, copy, cut, paste, share
- Works offline (PWA) after first visit
- Mobile-friendly layout

## Quick start

Just open `index.html` in a browser, or visit the live demo.

No installation or build required.

### Phonetic examples

| Roman      | Odia   |
| ---------- | ------ |
| `yaahaa`   | ଯାହା   |
| `kathaa`   | କଥା    |
| `oRiaa`    | ଓଡ଼ିଆ  |
| `bhaaShaa` | ଭାଷା   |
| `swaagat`  | ସ୍ୱାଗତ |

Toggle phonetic mode with the toolbar button or **Alt + P**.

## Keyboard shortcuts

| Shortcut                            | Action                         |
| ----------------------------------- | ------------------------------ |
| **Alt + P**                         | Phonetic mode on / off         |
| **Esc** (while composing)           | Revert current word to Roman   |
| **Alt + L**                         | Line numbers on / off          |
| **Alt + K**                         | Show / hide virtual keyboard   |
| **Ctrl + Z**                        | Undo                           |
| **Ctrl + Y** / **Ctrl + Shift + Z** | Redo                           |
| **Ctrl + S**                        | Download `.txt`                |
| **Ctrl + O**                        | Open `.txt`                    |
| **Esc**                             | Exit focus mode / close dialog |

## Project structure

```
index.html          Main page
app.js              Toolbar, theme, import/export, shortcuts
editor.js           Textarea, undo/redo, line numbers, stats, storage
keyboard.js         Virtual keyboard rendering + conjunct reference
phonetic.js         Roman → Odia converter (pure, also works in Node)
phonetic-mode.js    Phonetic UI integration
data.js             Character groups + conjunct tables
base.css / editor.css / keyboard.css / print.css
assets/             Favicon etc.
manifest.json       PWA manifest
sw.js               Service worker (offline cache)
```

## Local development

```bash
# any static server works
npx serve .
# or
python -m http.server 8080
```

Open http://localhost:8080

## License

MIT © Srinibash Samal
