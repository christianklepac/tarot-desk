# Tarot Desk

A personal tarot journal, installable as a phone app (PWA). Set the spread before the draw, name
the cards by typing or dictating them in one field, see them laid out, dictate your thoughts, and
browse or search past readings. A plain meditation timer sits beside the journal.

Live at https://christianklepac.github.io/tarot-desk/

## How it fits together

- **Database:** one private Google Sheet. Each tab is a table: row 1 is the header and records are
  found by ID, never by row position. Dates are `yyyy-mm-dd` text.
  - `Readings` A to K: ID (`R-0001`), date, time, spread, cards, layout (`row`, `cross`, `celtic`),
    thoughts, later notes (`[date time] words`, one block each), source link, app ref, added.
  - `Cards` A to G: ID (`C-0001`), reading ID, place, the place's meaning on that day, card,
    reversed (`yes`), clarifying (`yes`). Editing a spread never changes these.
  - `Spreads` A to F: ID, name, cards, meanings (one per line), layout, status (`hidden`). In a
    meaning, the words before a colon are the short label on the layout.
  - `Nicknames` A to C: nickname, card, added.
- **On the device:** a copy of the journal in IndexedDB (`td`). Unsent changes, drafts and the
  connection are in localStorage under `td.`, which is shared with the sister apps.
- **Backend:** `apps-script/td-backend.gs`, a small web app that reads and writes the sheet as its
  owner and checks a secret key. There is no Google sign-in.

- **Meditation timer:** the bell is made in the browser, with no sound files. The end bell is set on
  the audio clock when the timer starts, because Android slows page timers when the screen is off. A
  wake lock keeps the screen on. Only the last length is remembered (`td.mins`); sessions are not.

This repo is public. Readings, the sheet's ID and the key must never be committed.

## Files

- `index.html`: the app
- `cards.js`: the 78 cards and the code that turns words into cards
- `decks/rws/`: card pictures, with small ones in `t/`. See `decks/rws/SOURCE.md`
- `sw.js`: service worker, network-first for the app, cache-first for the pictures
- `apps-script/td-backend.gs`: the sheet's backend

## Connecting the sheet (once)

1. In the sheet: Extensions, then Apps Script. Replace the contents of `Code.gs` with
   `td-backend.gs` and save.
2. Choose `setup` in the function list and press Run. Approve the access prompt. Copy the key from
   the execution log.
3. Deploy, New deployment, type Web app. Execute as: Me. Who has access: Anyone. Copy the URL.
4. In the app: Connection, at the bottom of any page. Paste the URL and key, then Save.

After editing the script, use Deploy, Manage deployments, Edit, Version: New version, so the URL
stays the same. Running `setup` again makes a new key.

## Releasing a change

Bump `APP_VERSION` in `index.html` and `CACHE` in `sw.js`, run the tests, and merge to `main`.
GitHub Pages serves `main` from the root.

    node tests/cards.test.js
    node tests/app.test.js      # needs Playwright

Every app on this web address shares storage. This one uses the `td.` localStorage prefix and the
`td-v*` and `td-img` caches, and deletes only its own old `td-v*` caches.
