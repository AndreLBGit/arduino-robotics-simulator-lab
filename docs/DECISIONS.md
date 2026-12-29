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

## 5. Projects are a separate list (26 Dec 2026)

- **Decision:** `AS.projects` is beside `AS.lessons`. The two lists use the same step shape and the same `AS.LessonRun`.
- **Reason:** a project gives a goal and no wiring marks. The 26 lessons, their numbers and the saved progress do not change.
- **Rule:** each stage has one answer, and the test runs it. The start of a stage must not pass its own check.

## 6. The browser sends the program to the Uno (26 Dec 2026)

- **Decision:** `lib/board/` speaks the STK500 protocol of the Uno through Web Serial. The server only builds the program.
- **Reason:** the browser asks the person to select the port. The server needs no access to USB, and the same code can work on a website later.
- **Limit:** Chrome and Edge on a computer have Web Serial. Other browsers get the file for the Arduino IDE.

## 7. No compiler for the Uno in the browser (26 Dec 2026)

- **Decision:** the public website does not build a sketch for a real Uno. A local copy uses arduino-cli.
- **Reason:** the available WebAssembly build of avr-gcc has the GPLv3 licence, and its package does not include the matching source.
- **Result:** the website gives the `.ino` file. It can still read the text of the real Uno.

## 8. The wire test uses no library (26 Dec 2026)

- **Decision:** `AS.wireTest()` writes a sketch that controls the servo and the LCD directly.
- **Reason:** a beginner can run the test before the installation of a library. A failed test then shows a wire problem and not a library problem.

## 9. A project file and not an account (26 Dec 2026)

- **Decision:** a person continues on a different computer with a `.json` file.
- **Reason:** the website has no server storage, and children need no account. The file has the project and the place in the lesson, but no personal data.

## 10. The OLED display uses its own copy of the shapes and the font (28 Dec 2026)

- **Decision:** `lib/engine/rt/gfx.js` draws with the same steps as Adafruit_GFX. `lib/engine/rt/glcdfont.js` has its font and its BSD licence.
- **Reason:** each pixel must be at the same place as on a real display. The app needs no new npm package.
- **Result:** the part receives the real I2C bytes of the chip SSD1306. A sketch can also use only the `Wire` library.

## 11. The text of a page is below the workbench (28 Dec 2026)

- **Decision:** each public page has a text below the workbench. `lib/pages.js` makes it from the data of the lesson, project, challenge or example.
- **Reason:** a search engine reads the first HTML. A person can read the same text, so nothing is hidden.
- **Rule:** the text of a project or a challenge never shows a solution. `tests/pages.test.js` checks this.
- **Result:** the workbench still fills the first screen. A scroll inside its panels does not move the page.

## 12. The drawings of the parts are files (28 Dec 2026)

- **Decision:** the home page shows the parts as images from `/drawings/<kind>.svg`.
- **Reason:** Next.js sends a drawing in the page two times: as HTML and as data for React. The page had 474 kB and now has 265 kB.
- **Limit:** the arm of the servo leaves its box, so this drawing stays in the page.

## 13. The multimeter is a tool and a real load (29 Dec 2026)

- **Decision:** the meter is not a part of the project. During a run it adds one element to the live circuit. Without power it measures a separate circuit with its own source.
- **Reason:** a learner sees the same load, fuse and OL as on a real meter. The checks of a lesson use the project, so they do not see the meter.
- **Limit:** without power, a battery is not in the circuit and each pin of the Uno is open. A real chip can show a value there.

## 14. The circuit diagram has tags, and no general wire router (29 Dec 2026)

- **Decision:** `AS.diagram` starts at each pin of the Uno and draws the parts as a tree. A net with more than one piece gets a tag with its name at each piece.
- **Reason:** each block has its own frame, so lines and symbols cannot overlap. Real diagrams use tags for supplies and long connections too.
- **Symbols:** the resistor is the rectangle of IEC 60617. The app uses it everywhere in the diagram.
- **Proof:** `tests/diagram-reader.js` reads the connections from the lines, dots and tags only. They must be equal to `AS.netlist`.
- **Limit:** a net can have tags at two places that are near each other. A note and the remote control have no legs, so they are not in the diagram.

## 15. Blocks are a view of the sketch, with our own reader (29 Dec 2026)

- **Decision:** the text of the sketch is the only truth. `AS.blocks` in `lib/engine/blocks/` reads it as blocks. Each block edit is one replacement in the text.
- **Reason:** the code, the lessons, the checks and the files always agree. No block data goes into a project.
- **Not Blockly:** Blockly keeps its own workspace and does not read C++. We need a reader in each case, and two truths can become different.
- **Code with no block:** it shows as a code block with its real text. It can move, but it never changes.
- **Damaged text:** the reader gives the line and the reason. It does not guess, and it refuses each edit.
- **Limit:** a body without `{ }` gets them when a block goes in or out. They stay after the block goes back.
- **Limit:** a block that shares its line with a different block goes to its own line, and it stays there.
- **Proof:** each edit compares all words, signs and comments with the old sketch. A difference outside the changed block stops the edit. Only new `{ }`, `( )` and lines at the top can come.
- **Loop counters:** a new block never selects a counter by itself. The counter of a repeat block is not in the lists, because the block does not show it. A count block shows its counter, so its value is in the lists.
- **Repeat or count:** "repeat 10 times" shows only if the loop really turns 10 times. Each other `for` shows as a count block.
- **Start values:** a value that leaves the control part of a loop leaves a value that ends the loop, if the engine can calculate it (`lib/engine/blocks/start.js`). The step gets 1.
- **Endless loops:** an edit cannot make a count block endless if its start, limit and step are numbers (`lib/engine/blocks/turns.js`). A counter that is too large for its type is also endless.
- **Limit:** the engine does not know the numbers in variables and sensors. After an edit, `while (0 + b < goal)` or a step of `digitalRead(2)` can be endless.
- **Text from a stranger:** no word of a sketch is the key of a plain object. Very deep text gives an error or a code block.
