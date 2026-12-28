# Status

Read this file first. Do the first open task. Change this file in the same commit as the work.

## M0. Foundation
- [x] Next.js 16, ES modules, server routes, projects in the `data` folder
- [x] arduino-cli and AVR core on the laptop
- [x] Git author and credential helper for `arbindpd96`
- [x] Prettier and ESLint, one format pass
- [x] `cppCheck.ts` works with `clang++` and `g++`
- [x] Home page, 404 page, error page
- [x] README with pictures, animations (`scripts/media.mjs`) and install steps for students
- [ ] `app/global-error.tsx`, no line longer than 160 characters
- [x] Browser smoke test (`scripts/smoke.mjs`), also in CI
- [ ] API tests for the server routes
- [x] CI file and licence
- [ ] Skills `add-part` and `add-lesson`
- [ ] `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`

## M1. Workbench
- [x] Hover cards for each pin, board area, hole and part, Explain tool, key I, list of ports
- [x] Layouts: learn, build, code, canvas (`lib/ui/layout.js`)
- [x] Selection of many items, copy, paste, duplicate, notes, mini map (`lib/ui/group.js`, `lib/ui/minimap.js`, `lib/engine/circuit/clip.js`)

- [x] Robot challenges (`lib/engine/learn/challenges.js`, `lib/ui/challenge.js`) and share links (`lib/engine/learn/share.js`, `lib/ui/share.js`)
- [x] Public website: the server refuses its API, and the browser saves (`lib/ui/sync.js`)
- [x] `CONTRIBUTING.md`, issue forms, first tasks on GitHub
- [x] Home page as a lab bench (`app/page.tsx`, `components/home/`, `lib/home/`), link cards (`scripts/cards.mjs`)
- [x] Visit counter of the public website (`components/Visits.tsx`, `lib/visits.js`)
- [x] New design and new lesson texts (`app/lab.css`, `lib/ui/`, `lib/engine/learn/words.js`), layout for phones
- [x] Project file: save, open, continue (`lib/engine/learn/file.js`, `lib/ui/files.js`, `components/home/OpenFile.tsx`)
- [x] Code guide (`lib/engine/learn/lookup.js`, `lib/ui/lookup.js`)
- [x] 16 projects in four levels (`lib/engine/learn/projects-1.js` to `projects-4.js`, `app/(lab)/build/`)
- [x] Website on Vercel, search data (`lib/site.ts`, `app/sitemap.ts`, `app/robots.ts`, `components/Questions.tsx`)

## M2. Part platform and P1 catalogue
- [ ] One file for each part, contract test, demos
- [ ] New solver elements
- [ ] Bus decoders and libraries
- [ ] All P1 parts

### Version 2.2.0: seven common parts (milestone on GitHub)
- [x] Joystick (#13) and relay module (#14): `lib/engine/parts/kit.js`
- [ ] Full check (`npm run verify`) of the joystick and the relay module. It did not run yet.
- [ ] Keypad (#15): the part, the `Keypad` library, the wire test and the example `keypad` work. Open: tests, code guide entry, pictures, README, catalogue.
- [ ] Stepper motor (#16): the part, the `Stepper` library and the wire test exist. The example `stepper` has two wiring errors: the potentiometer has no wires, and the wire on `bp25` uses an occupied hole. Open: the same list as the keypad.
- [x] IR receiver with remote control (#18): `lib/engine/parts/kit.js`, library `IRremote` in `lib/engine/rt/libs.js`
- [ ] Clock DS3231 (#17), OLED (#19)

## M3. Instruments
- [ ] Multimeter with probes and fuses
- [ ] Oscilloscope, supply, function generator, logic analyser

## M4. Environment
- [ ] World model, scenes, panel, feedback

## M5. Real compiler and real board
- [x] Server build with arduino-cli (`lib/server/build.ts`, `app/api/build`)
- [x] Send to a real Uno with Web Serial (`lib/board/`, `lib/ui/uno.js`), wire test (`lib/engine/learn/wiretest.js`)
- [ ] Test with a real board. The present tests use `scripts/pretend-uno.js`.
- [ ] Install the Arduino libraries for Servo, LCD, DHT and NeoPixel. Ask the user first.
- [ ] avr8js core, fixtures

## M6. 3D bench
- [ ] Bench, models, live state, fallback

## M7. Course
- [ ] Lessons 27 to 72

## M8. Release
- [ ] P3 parts, README media, final review

## Later
- [ ] Raspberry Pi

## Last green run
28 Dec 2026: format, lint, typecheck, 461 unit tests, 116 sketches and the build. 11 browser tests.
