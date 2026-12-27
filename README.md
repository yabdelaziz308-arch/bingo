# Bingo

A bingo game for the browser. Play against the computer with numbers or your own words, or print cards for a group.

**[Play it here](https://bingo-six-wheat.vercel.app)**

![A 5 × 5 bingo card with lime stamps, next to the drawn ball and the computer's hidden card](docs/screenshot.png)

## How to play

Choose how to win, a card size (3 × 3, 4 × 4 or 5 × 5) and what goes on the cards, then pick your card.

- **5 lines:** you and the computer take turns calling from your cards. Each full row, column or diagonal stamps a letter. Stamp all of BINGO first to win.
- **A row, Four corners or Full card:** a new ball comes up every 5 seconds. Find it on your card, tap it, and press **BINGO!** before the computer calls it. A ball you miss goes back in and comes up again later.

Choose **Easy** for a computer that makes mistakes and 8 seconds for each ball instead of 5.

You can use your own words in any language, including Arabic. They are saved only in your browser.

**Print cards** makes up to 100 cards, four to a page, with a call list for the person reading them out.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 (22.12 or later), 24 or 26.

```sh
npm install
npm run dev
```

Then open the address it shows.

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the game while you work on it |
| `npm test` | Tests the rules and the computer player |
| `npm run build` | Builds the site into `dist` |

## How it's built

TypeScript and [Vite](https://vite.dev), with no framework and no server. The code is in `src`:

- `rules.ts`: cards, ways to win and who has won
- `computer.ts`: how the computer chooses in the 5 lines game
- `main.ts`: the screens and the flow of a game
- `setup.ts`, `settings.ts`: the choices before a game, and saving them
- `board.ts`, `effects.ts`, `print.ts`: cards, motion and sound, and printing

The typeface is [Baloo Bhaijaan 2](https://fonts.google.com/specimen/Baloo+Bhaijaan+2), under the SIL Open Font License.

`old/index.html` is the first version of the game, kept as a single page.
