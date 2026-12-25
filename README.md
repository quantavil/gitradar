# GitRadar

**GitRadar** shows the trending GitHub repositories of any day, week, month or year, and can point out the ones that matter using your own AI key. There is no server of its own: it is a static app, and everything you keep stays in your browser.

---

## Features

- **Any report, any date**: Day / Week / Month / Year, a timeline you can tap or drag across, and a date button to jump straight to a past report. A repo is listed once, in the newest report you are looking at.
- **Highlight**: one button asks your model which repos on screen matter, marks them and says why. It works on a single report, a dragged range of reports, or rows you selected.
- **No buttons on rows**: swipe right to save, left to hide, with Undo. Drag down (or long press on touch) to select several. Right click for the same actions.
- **Saved and Hidden**: searchable, sortable lists. Hiding a selection never removes anything from Saved.
- **Local only**: saved and hidden repos live in IndexedDB and sync across tabs. Export and import JSON from Settings.
- **Themes**: System, Light, Dark, Nord, Dracula, Solarized and Rosé Pine.

## AI setup

Open Settings, choose **OpenRouter** or **Google Gemini**, paste your key and press **Verify**. The model list is fetched from the provider; pick one. Optionally describe what interests you.

The key is stored in this browser's `localStorage`, is sent only to the provider you chose, and is left out of backups. A content security policy stops the page from connecting anywhere else. Anyone who can use your browser profile can read the key, so give it a spending limit.

Highlight sends the name, language, star counts and description of the repos in view.

## Keyboard

|     Key      | Action                                   |
| :----------: | ---------------------------------------- |
| <kbd>S</kbd> | Save the focused repo (or the selection) |
| <kbd>D</kbd> | Hide it                                  |
| <kbd>O</kbd> | Open it on GitHub                        |

Arrow keys move between rows, <kbd>Shift</kbd> with an arrow selects, <kbd>Space</kbd> toggles the selection and <kbd>Esc</kbd> clears it.

## Technology Stack

Svelte 5 (runes), Vite+, TypeScript 7, `idb-keyval`, Schibsted Grotesk (self-hosted), Bun. Data: `https://quantavil.github.io/trendshift/data/` (static JSON from [quantavil/trendshift](https://github.com/quantavil/trendshift), scraped from trendshift.io).

---

## Quick Start

### 1. Install Dependencies

```bash
bun install
```

### 2. Start Development Server

```bash
bun run dev
```

### 3. Run Unit Tests

```bash
bun run test
```

### 4. Full Verification (Typecheck + Tests + Build)

```bash
bun run verify
```

---

## License

[MIT License](LICENSE) © 2026 quantavil
