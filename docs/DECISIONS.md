# Decisions

One short record for each decision.

## 1. Heading font from an npm package (26 Dec 2026)

- **Decision:** the home page and the link cards use Bricolage Grotesque from `@fontsource-variable/bricolage-grotesque`.
- **Reason:** `next/font/google` downloads the font at each build. The npm package has a fixed version, so a build needs no other download.
- **Licence:** SIL Open Font License 1.1.

## 2. Link cards from Chrome, not from `next/og` (26 Dec 2026)

- **Decision:** `scripts/cards.mjs` makes a PNG file for each lesson, challenge and example. Git has the files.
- **Reason:** the drawings use SVG text, gradients and filters. Chrome shows them exactly as the app does.
- **Result:** run `node scripts/media.mjs cards` after a change to a title or a circuit. A unit test finds a missing card.

## 3. The home page runs the real engine (26 Dec 2026)

- **Decision:** the race and the circuit on the home page use `lib/engine`, not a film.
- **Reason:** the visitor sees what the product does. `tests/home.test.js` checks each result that the page describes.

## 4. Visit counter from `@vercel/analytics` (26 Dec 2026)

- **Decision:** the public website uses Vercel Web Analytics. The layout adds it only in a build on Vercel.
- **Reason:** the author wants to know which pages people use and where they come from. This tool needs no cookies and no server of our own.
- **Privacy:** `lib/visits.js` removes the text after `#` and `?`, and the project name. A shared link has the full project there.
