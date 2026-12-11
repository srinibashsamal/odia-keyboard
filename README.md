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
| `aNGgaara` | ଅଙ୍ଗାର |
| `bhaaShaa` | ଭାଷା   |
| `swaagat`  | ସ୍ୱାଗତ |
| `Ajnaa`    | ଆଜ୍ଞା  |
| `sakaaLa`  | ସକାଳ   |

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
index.html              Main page
styles/
  base.css              Shared tokens, header, footer, dialogs
  editor.css            Toolbar, phonetic bar, textarea, status
  keyboard.css          Virtual keyboard + conjunct reference
  print.css             Print styles
scripts/
  app.js                Toolbar, theme, import/export, shortcuts
  editor.js             Textarea, undo/redo, line numbers, stats, storage
  keyboard.js           Virtual keyboard rendering + conjunct reference
  phonetic.js           Roman → Odia converter (pure, also works in Node)
  phonetic-mode.js      Phonetic UI integration
  data.js               Character groups + conjunct tables
assets/                 Favicon etc.
manifest.json           PWA manifest
sw.js                   Service worker (offline cache)
```

## Why I Built This

Many people don't have Odia language or keyboard support set up on their devices, which makes typing in Odia difficult, especially on systems where the language isn't readily available. At the same time, not everyone wants to install additional software or configure their entire system just to type in Odia occasionally.

This is what inspired me to build this browser-based Odia keyboard. The idea is simple: make Odia typing accessible to everyone, directly from their browser, without requiring any installation or system-level configuration.

Another important aspect is privacy. The keyboard does not rely on any third-party services or external typing tools. It does not track users or collect, transmit, or store their typing data. Everything happens locally in your browser.

## License

MIT © Srinibash Samal
