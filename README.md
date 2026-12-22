# Okey

Classic Turkish Okey against three bots, in your Chrome toolbar. It opens with one click, saves as you play and works offline.

<p align="center">
  <img src="assets/gameplay.jpg" alt="The Okey table: three opponents, the deck, the indicator tile and the player's rack" width="760">
</p>

## Features

**Play**
- Three difficulty levels and three match lengths
- Drag tiles freely on the rack, or use **Sort runs** and **Sort pairs** (undo with Ctrl/Cmd + Z)
- An interactive tutorial opens on the first launch and stays available in the menu
- Matches save automatically, and you can keep several and switch between them
- Play in the toolbar popup or in a separate window

**Progress**
- 12 ranks in 4 leagues, shown on an illustrated street called Neighborhood Road
- Statistics for matches, placements, finishes, streaks and difficulty levels

**Look and sound**
- 15 animated characters, 4 table themes and 3 graphics levels
- Holiday decorations, costumes and greetings, which you can turn off: 12 holidays in Turkish, and New Year, Valentine's Day and Halloween in the other languages
- Music and sound effects generated live in the browser, with no audio files
- Turkish, English, French, German, Italian, Chinese and Japanese

| Neighborhood Road | Music | Menu |
| --- | --- | --- |
| <img src="assets/rank-road.jpg" alt="Neighborhood Road with the current rank and the next one" width="250"> | <img src="assets/music.jpg" alt="Music panel with the instruments tab" width="250"> | <img src="assets/menu.jpg" alt="Menu drawer in the Night theme" width="250"> |

## Install

1. Clone the repository, or download it as a ZIP and unpack it:

   ```bash
   git clone https://github.com/ens159/chrome-extension-okey.git
   ```

2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the folder that contains `manifest.json`.
4. Pin **Okey** to the toolbar and click its icon.

To update, pull the latest changes and press the reload button on the extension's card. Don't remove the extension: Chrome deletes its saved games and rank with it.

## How to play

Each turn, draw a tile from the deck or take the last tile discarded by the player on your left, then discard one. You win the hand when your 14 remaining tiles form complete sets and you drag the last tile to the centre.

- **Run:** three or more consecutive numbers in one colour; a 1 can also follow a 13
- **Group:** three or four tiles with the same number in different colours
- **Pairs:** seven identical pairs, instead of runs and groups
- **Okey:** the wild tile, one higher than the indicator in the same colour

### Scoring

Everyone starts a match with the same points: 10 in Short, 20 in Classic and 40 in Long. When someone wins a hand, the other three lose points. The match ends when a player reaches zero.

| Finish | Points lost |
| --- | --- |
| Normal | 2 |
| Discarding the okey | 4 |
| Pairs | 4 |
| Pairs, discarding the okey | 8 |
| Deck runs out | 0 |

### Ranks

Your place in a match earns or costs league points (LP):

| Difficulty | 1st | 2nd | 3rd | 4th |
| --- | --- | --- | --- | --- |
| Easy | +10 | +4 | 0 | −3 |
| Normal | +30 | +12 | 0 | −8 |
| Hard | +70 | +30 | +5 | −10 |

These are the values for a Short match. Classic multiplies them by 2.2 and Long by 4.6. The higher your rank, the less you gain and the more you lose, and you can drop back a rank.

| League | Ranks (LP needed) |
| --- | --- |
| New at the Table | Rookie (0) · Kibitzer (25) · Apprentice (60) |
| The Coffeehouse Stove | Tea Runner (110) · Stove Keeper (180) · Coffee Maker (270) |
| Neighbourhood Traders | Journeyman (380) · Corner Grocer (520) · Shopkeeper (700) |
| Tactics & Cunning | Horse Thief (920) · Pair Chaser (1180) · Fox (1500) |

## Music

The sound starts muted. Open the music panel to turn it on.

- **Themes:** seven pieces, from a tea garden to a night shift
- **Instruments:** piano, guitar, violin, cello, ney, clarinet, bağlama and qanun, with a new piece on every click
- **Play random:** one instrument or a mix, with a made-up title
- **New version:** recomposes whatever is playing

## Privacy

The game collects nothing and makes no network requests. Its only permission is `storage`, which keeps your games, rank and settings in your own browser.

## Development

Plain JavaScript, HTML and CSS (Manifest V3), with no dependencies and no build step. Edit a file, reload the extension and open it again.

| Files | Purpose |
| --- | --- |
| `game.html`, `game.js` | Page, game flow, drag and drop, tutorial |
| `logic.js` | Rules, winning hands, bot decisions |
| `league.js`, `road.js`, `rankstage.js` | Scoring, ranks, Neighborhood Road, rank-up scenes |
| `store.js`, `settings.js` | Saves and history, menu and statistics |
| `music.js`, `audio.js` | Live music, sound effects |
| `scenes.js`, `emotes.js` | Match transition cards, character animations |
| `holidays.js`, `costumes.js`, `greet.js`, `scenes-days.js` | Holiday calendar, costumes, greetings and cards |
| `i18n.js`, `_locales/` | In-game texts, store name and description |
| `*.css` | `style.css` is the base, `skin.css` the current look, the rest belong to the scenes |

When you contribute:

- Work on a branch named `feat/…`, `fix/…` or `ui/…` and open a pull request.
- Add every new text to all seven languages in `i18n.js`.
- Never rename or reshape stored data without a migration. Players must keep their ranks and saved games after an update.

## Contributors

- [ens159](https://github.com/ens159)
- [akifnar](https://github.com/akifnar)

## Fonts

The bundled Nunito and Fredoka fonts use the SIL Open Font License. Their licence texts are in `fonts/`.
