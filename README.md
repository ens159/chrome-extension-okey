# Okey Chrome Extension

A browser-based Okey game built as a Chrome extension using JavaScript, HTML, and CSS.

<p align="center">
  <img src="assets/gameplay.png" alt="Okey Chrome Extension gameplay screenshot" width="900">
</p>

## Overview

This project brings the classic tile-based Okey game into a browser extension. The interface includes a game table, tile rack, draw pile, indicator and Okey tiles, and other players around the table.

The project is developed collaboratively by **[ens159](https://github.com/ens159)** and **[akifnar](https://github.com/akifnar)**.

## Features

- Play Okey against 3 bots on **Easy**, **Normal** or **Hard**
- **Scored matches** (Short 10 / Classic 20 / Long 40 points): when a hand ends, everyone except the winner loses points; the match ends when someone reaches zero
- **League**: earn or lose LP after every match across 4 leagues and 12 ranks, from *Acemi* to *Tilki*. Each league has its own emblem base and each rank its own icon. Higher ranks give less LP for good finishes and take more for bad ones, so you can also drop a rank. The rank road shows only the ranks you have reached plus the next one
- Drag-and-drop rack (flat or 3D), one-click **Sort runs** / **Sort pairs**, undo
- Finish by dragging your last tile to the centre; finishing with the okey or with pairs scores more. When the okey can finish your hand it beats like a heart, and an okey finish gets its own animation
- 15 animated characters, 4 themes, synthesized music with a track picker and separate music/effects volume
- Interactive tutorial: a guided practice hand (opens on first launch, available any time from the menu)
- Statistics: matches, placements, hands won and lost, okey and pair finishes, streaks, results by difficulty
- Automatic save and resume, separate window mode
- 7 languages: Turkish, English, French, German, Italian, Chinese, Japanese

### Scoring

| Finish | Points lost by the other three |
| --- | --- |
| Normal | 2 |
| Discarding the okey | 4 |
| Pairs | 4 |
| Pairs + discarding the okey | 8 |
| Deck runs out | 0 |

LP per match by placement (1st / 2nd / 3rd / 4th): Easy `+10 / +4 / 0 / 0`, Normal `+30 / +12 / 0 / −8`, Hard `+70 / +30 / +5 / −10`, multiplied by match length (Short ×1, Classic ×2.2, Long ×4.6). The rank you hold when the match starts scales the result: gains ×(1 − 0.4·r/11), losses ×(1 + 0.8·r/11), where r is 0 for the first rank and 11 for the top one (top rank: gains ×0.6, losses ×1.8). Rank thresholds: 0, 25, 60, 110, 180, 270, 380, 520, 700, 920, 1180, 1500 LP. Using the simulated placement rates, an average player reaches the top in about 200 Classic or 70 Long matches against Normal bots, and a strong player in about 45 against Hard bots.

| League | Ranks |
| --- | --- |
| Masaya Yeni Oturanlar | Acemi · Yancı · Çırak |
| Kahvehane Ocağı | Çaycı · Ocakçı · Kahveci |
| Mahalle Esnafı | Kalfa · Mahalle Bakkalı · Esnaf |
| Taktik ve Kurnazlık | At Hırsızı · Çifte Giden · Tilki |

**Test mode:** rename the game to `admin_deneme` to load sample statistics and league data (1170 LP) and set the hand up so that discarding the okey ends the match in first place, which shows the okey effects, the match result and a rank-up. The values were tuned by simulating 3,700+ bot matches and live in one place: `league.js`.

## Tech Stack

- **JavaScript** — game behavior and logic
- **HTML** — page structure
- **CSS** — layout and visual styling
- **Chrome Extensions** — browser integration

## Installation

You can load the extension locally in Google Chrome:

1. Clone this repository:

   ```bash
   git clone https://github.com/ens159/chrome-extension-okey.git
   ```

2. Open Chrome and go to `chrome://extensions`.
3. Turn on **Developer mode**.
4. Click **Load unpacked**.
5. Select the cloned project folder — the folder containing `manifest.json`.
6. Open the extension and try it out.

## Project Structure

The main files currently used by the project include:

| File | Purpose |
| --- | --- |
| `manifest.json` | Chrome extension configuration |
| `game.html` | Game page structure |
| `game.js` | Game flow, rendering, drag and drop, match screens, effects, interactive tutorial |
| `logic.js` | Rules: deck, winning hands, bot decisions |
| `league.js` | Match scoring, LP, ranks, rank emblems, rank-up and rank-down screens |
| `store.js` | Saves, hand and match history (`chrome.storage`) |
| `settings.js` | Menu and statistics |
| `audio.js` / `music.js` | Sound effects and synthesized music |
| `i18n.js` + `_locales/` | Translations (in-game texts and store name/description) |
| `style.css` | Visual styling |

## Development

This is a collaborative project. We use Git and GitHub to manage source code, track changes, and work on features.

When contributing, please keep changes focused and use clear commit messages. For larger changes, consider working on a separate branch and opening a pull request.

## Contributors

- [ens159](https://github.com/ens159)
- [akifnar](https://github.com/akifnar)

---

Made with JavaScript and a love for Okey.
