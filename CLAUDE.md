# Arduino Uno simulator

A local-first Next.js app. A learner makes a circuit, writes a sketch, runs it and measures it. Read `docs/STATUS.md` first. It shows the next task.

## Rules
1. Read `CLAUDE.local.md` if it exists. It has the rules of the present computer. Git ignores it.
2. Before a commit, run `npm run verify` one time. It must pass.
3. Ask the user before a download that is not an npm package.
4. Ask the user before each upload to a real board.
5. Git: commit after each green task on the branch `staging`. Do not send commits to GitHub. The user does this.
6. Add an npm dependency only with a reason in `docs/DECISIONS.md`.
7. Update `docs/STATUS.md` in the same commit as the work.
8. `main` has stable versions only. For a new version, change `CHANGELOG.md` and the version in `package.json`, merge `staging` into `main` and add a tag such as `v1.1.0`. The tag makes the GitHub release.

## Writing rule
All UI text, comments, README and docs use ASD-STE100 Simplified Technical English:
- an instruction has 20 words at most, a description 25,
- active voice,
- one idea in a sentence,
- no semicolons and no idioms.

`tests/info.test.js` checks hover texts for this.

## Structure
- `lib/as.js`: the shared object `AS`.
- `lib/engine/**`: no DOM code. `cpp/` compiler, `rt/` runtime and libraries, `circuit/` solver, `proto/` bus decoders, `world/` environment, `avr/` real chip core, `sim/`, `learn/` lessons, checks, guide and hover texts.
- `lib/engine/parts/<kind>.js`: one file for each new part. `lib/engine/rt/<library>.js`: one file for each new library.
- `lib/engine/blocks/`: block coding. `read.js` reads a sketch as blocks, `edit.js` changes its text, `forms.js` has the words of each block.
- `lib/ui/**`: plain DOM classes. `workspace.js` is the flat editor. `three/` is the 3D view.
- `lib/server/**`: `guard`, `store`, `cppCheck`, `build`.
- `app/**`: pages and API routes. `components/Workbench.tsx` mounts `AS.App`.
- `tests/*.test.js`: unit tests. `e2e/*.spec.ts`: API and browser tests.

## Commands
- `npm run dev`: local server.
- `npm run verify` (format, lint, typecheck, unit tests, build), `npm run test:e2e`, `node tests/run.mjs <name>`.
- `npm run format`: Prettier.
- `node scripts/media.mjs`: README media, against the local server.

## Never break
- The 26 first lessons, their checks and the guide. They read `sim.part(id).st`, `sim.problems()`, `sim.circuit.pins`, `sim.serial` and `h.held()`.
- The `Workspace` members that `coach.js` uses. `ws.sel` stays a single item.
- A project with no `world` field behaves as before M4.
- The app works with no compiler and no toolchain installed.
- The engine does not import DOM code or `three`.
- The API accepts only local hosts (`lib/server/guard.ts`).

## Add a part
Use the skill `add-part`. In short:
1. Make `lib/engine/parts/<kind>.js` with `def`, `view`, `info`, `demo`, and `model` for P1.
2. Use a model class of `docs/CATALOGUE.md`. Read the environment with `api.env()`.
3. Give each leg a hover text.
4. If the part needs a library, add the JS class, the stub header and the `proto` decoder.
5. Run the `parts` tests. Mark the row in `docs/CATALOGUE.md`.

## Add a lesson
Use the skill `add-lesson`. In short:
1. Add it to `lib/engine/learn/lessons-<n>.js` with `start()`, steps, `solution()` and checks.
2. A check reads the electrical result.
3. The test runs the solution, and it must pass in `Simulator` mode.
4. Mark the row in `docs/COURSE.md`.

## Files under docs/
- `PLAN.md`: milestones M0 to M8.
- `STATUS.md`: a check box for each task, and the date of the last green run.
- `ARCHITECTURE.md`: engines, data flow, the `io` interface, the device interface.
- `DECISIONS.md`: one short record for each decision.
- `CATALOGUE.md`: the parts and their status.
- `COURSE.md`: the lessons and their status.

## .claude/
Two skills are useful, because 100 parts and 46 lessons repeat the same long steps:
- `.claude/skills/add-part/SKILL.md`
- `.claude/skills/add-lesson/SKILL.md`

Each has the full steps, a template file and the test command. Do not add other commands. `npm run verify` is sufficient.
