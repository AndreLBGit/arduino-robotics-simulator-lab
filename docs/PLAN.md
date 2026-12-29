# Plan: Arduino Uno simulator

## 1. Facts

**Verified in the code**
- `makeIo()` in `lib/engine/sim/sim.js` is the only bridge from the sketch to the circuit.
- The scheduler gives a task the limit `R.lim`. This is the next event, or 2000 µs at most.
- Servo, sonar and 74HC595 read pin edges with `inputs` and `input(P, api, pin, lv, t)`.
- NeoPixel, DHT11 and LCD use shortcuts: `io.neopixel`, `io.dht`, `io.i2c(addr).lcd(...)`.
- `AS.netlist` merges each wire into one net with union-find. A wire has no solver element, so it has no current value.
- Only the 20 Uno pins have an `AS.Trace`.
- A part drawing is `AS.views[kind] = { d(part) -> SVG text, u(q, st, part, P, sim) }`.
- `tmp36`, `dht11`, `ldr`, `pir` and `sonar` keep their environment values in `part.props`.
- The circuit does regular checks each 10.2 ms.
- Coach, app and lessons use about 40 members of `Workspace`. `ws.sel` holds one item.
- The 26 lessons are L01 to L26 in 5 levels. Checks use `h.edges`, `h.period`, `h.seated`.

**Assumed**
- The solver iteration can hold a new non-linear element (MOSFET, op-amp limit, current limit).
- `checkLevel` in `circuit.js` is the one place where a pin level changes.
- Headless Chromium on the runner can make a WebGL context in software.
- avr8js runs near 1x real time on this laptop.

## 2. Decisions

| Topic | Decision | Reason |
|---|---|---|
| A. 3D | A second view of the same project. The flat canvas stays the editor. | Hole pitch is 2.54 mm. Exact wire work in perspective is slow, and the coach is tightly coupled to the SVG layers. |
| B. Catalogue | 126 kinds in 18 model classes. One data file for each part. | "Every possible part" has no end. The classes make a new part cheap. |
| C. Environment | One `AS.World` for each project. A project without a world behaves as it does today. | The 26 lessons do not change. |
| D. Instruments | The multimeter is a tool with two probes. The oscilloscope and the supply are parts with probe wires. | The solver then loads the circuit as a real meter does. |
| E. Course | 72 projects in 8 levels. All 26 present lessons stay. | See `docs/COURSE.md`. |
| F. Compiler | Two engines. "Simulator" (JS) is the default. "Real chip" (avr8js and arduino-cli) is optional. | Step debugging and lessons need the JS engine. The real path needs a download. |
| React | React owns the shell only. `lib/ui` stays plain DOM. | A port is a risk to all lessons and gives no user value. |

**Limits to tell the user**
- Mains voltage is not simulated. A relay switches a 12 V lamp.
- Radio parts talk to a virtual partner panel, not to a real network.
- The 3D view does not edit wires.
- "Real chip" mode has no variable view.

## 3. Milestones

Each milestone ends with a working app, a green `npm run verify` on the runner, and a commit. Do them in this order.

### M0. Foundation
**Work**
- Done: `git init`, the author `arbindpd96` for this repository only, and the credential helper.
- Add Prettier (`printWidth: 120`) and ESLint with `eslint-config-next`. Do the format pass as one commit with no other change.
- Change `tests/clang-check.js` to `.mjs`.
- Make `cppCheck.ts` detect `clang++` or `g++` and select the flags (`-fmax-errors=20`, `-fno-diagnostics-show-caret` for g++).
- Remove the file-tracing warning: add `outputFileTracingIncludes` for `lib/server/arduino/**` (assumed fix).
- Add `playwright.config.ts` with the projects `api` and `chromium`, and `e2e/smoke.spec.ts`.
- Add `app/page.tsx` (home from `lib/catalog.ts`), `components/Continue.tsx`, `app/not-found.tsx`, `app/error.tsx`, `app/global-error.tsx`.
- Add `CLAUDE.md`, `docs/*`, `.github/workflows/ci.yml`, `LICENSE`.

**Accept**
- The number of unit tests is the same before and after the format pass.
- No line is longer than 160 characters.
- The smoke test blinks the LED of lesson 1 on the runner.

**Risk**
- The runner has no browser. Then only the `api` project runs there, and browser tests run in CI.

### M1. Workbench
**Work**
- Hover cards: `lib/engine/learn/info.js` with `AS.info.of(project, target) -> { title, tags, lines, warn? } | null`. The target is `{ part, pin }`, `{ part, area }` or `{ part }`.
- Uno areas: `usb`, `jack`, `reset`, `chip`, `icsp`, `crystal`, `ledL`, `ledTX`, `ledRX`, `ledON`.
- The card shows after 300 ms. It does not show during a drag. Touch uses an "Explain" tool. The key `i` opens the card for the focused part. A "Board guide" dialog lists all texts.
- Layouts: `app.setLayout('learn' | 'build' | 'code' | 'canvas')`. In `build`, the palette is a left column.
- Selection: `ws.sels: Set<string>` and `select(s, { add })`. `ws.sel` stays as the primary item.
- Shift and drag makes a selection frame. Space and drag moves the view.
- `lib/engine/circuit/clip.js`: `AS.clip.copy(project, ids)` and `AS.clip.paste(project, clip, dx, dy) -> ids`.
- Keys: duplicate, copy, paste, select all, fit, zoom.
- The part `note`, and a mini map.

**Accept**
- `tests/info.test.js` proves a text for all 32 Uno sockets, each area, each breadboard strip and each leg of each part.
- The tests for guide and lessons pass with no change.
- An e2e test completes lesson 1 by drag.

**Risk**
- The selection change can break the coach. Disable the selection frame while the coach has a drag.

### M2. Part platform and P1 catalogue
**Work**
- Move each part to `lib/parts/<group>/<kind>.js`. The file exports `{ def, view, model?, info, demo }`.
- `demo = { project(), code, expect(h) }`. One generic test runs each demo. The palette shows it as "Try it".
- New solver elements in `circuit.js`: MOSFET, zener, op-amp with supply limits, regulator with dropout, relay contact, voltage source with current limit.
- `lib/engine/proto/`: decoders that change pin edges to bytes: `i2cSlave`, `spiSlave`, `uart`, `oneWire`, `dht`, `ws2812`, `ir38k`, `hx711`, `tm1637`.
- A device has one byte-level interface: `{ addr?, write(bytes, t), read(n, t), transfer?(byte, t) }`. The JS libraries call it directly. The decoders call it in "Real chip" mode.
- New `io` members: `spi(csPin)`, `uart(rx, tx, baud)`, `oneWire(pin)`.
- Change LCD, NeoPixel and DHT11 to this model. Keep the shortcut as the fast path of the JS engine.
- JS libraries in `lib/engine/rt/libs/`, one file each, with a stub header in `lib/server/arduino/`: SPI, SoftwareSerial, Stepper, Keypad, IRremote, OneWire, DallasTemperature, RTClib, Adafruit_SSD1306 with GFX, TM1637Display, LedControl, MPU6050, NewPing. Add `avr/wdt.h`, `avr/sleep.h` and `avr/pgmspace.h` with simple behaviour.
- All P1 parts of `docs/CATALOGUE.md`.

**Accept**
- The 26 lessons pass.
- Each part passes the contract test: a text for each leg, a demo that runs, no problem of the type error in the demo.

**Risk**
- A solver change moves a voltage in a lesson. Run `lessons.test.js` after each new element.

### M3. Instruments
**Work**
- Multimeter: a tool of the workbench, not a part. It has a dial and two probes. The project, the file and the links do not contain it. A probe does not fill a hole.

| Dial | Model between the probes | Display |
|---|---|---|
| V DC | 10 MΩ | Mean of 300 ms |
| V AC | 10 MΩ | RMS without the DC part |
| mA | 1 Ω, fuse 200 mA | Current of the element |
| 10 A | 0.01 Ω, fuse 10 A | Current of the element |
| Ω | 1 V source with 1 kΩ | `OL` above the range |
| Continuity | Same as Ω | Beep below 50 Ω |
| Diode | 1 mA source | Forward voltage or `OL` |

- The display has 1999 counts, automatic range and 3 updates each second.
- The fuse opens when the current is above its limit for 10 ms. The meter then shows 0 and its panel gives the cause.
- Wire current: `AS.netlist(project, openWire)` leaves out one wire. The meter is then in series between its two ends.
- `circuit.watch(net) -> AS.Trace` gives a trace for any net.
- `scope`: 2 channels with ground clips. It has time and voltage for each division, trigger (edge, level, auto, normal, single), cursors, and frequency, duty and peak values.
- `psu`: 0 to 30 V, limit 0 to 3 A, CV and CC lights.
- `fgen` (sine, square, triangle) and `logic8` (8 channels with I2C, SPI and UART decoding from `proto/`).

**Accept**
- Unit tests: the voltage of a divider within 1 %, a blown fuse across 5 V, `OL` on an open circuit, the trigger on a 1 kHz PWM signal.

**Risk**
- The meter load changes a lesson check. `tests/lessons.test.js` runs each solution with a voltmeter and with an ammeter.

### M4. Environment
**Work**
- `lib/engine/world/world.js`: `AS.World` with `get(q, part?)`, `set(q, v)`, `add(q, amount, part)`, `step(dtMs)`.
- Quantities: `tempC`, `humidity`, `lux`, `soundDb`, `gasPpm`, `smoke`, `flame`, `pressureHpa`, `soilPct`, `rain`, `waterPct`, `magnetMt`, `motion`, `tilt`, `accel`, `usbV`, `vinV`, `hour`.
- Distance stays a property of each sensor. The robot arena gives it for the robot.
- Scenes in `world/scenes.js`: room, greenhouse, night street, fire test, cold store, robot arena. A scene has base values and a day curve. The world clock can run 1 day in 2 minutes.
- A sensor reads with `api.env('tempC')`.
- **Rule:** if `project.world` is absent, `env` returns the property of the part. This is the present behaviour, so the lesson sliders work with no change. With a world, the slider of a part shows the world value and has a "Local" switch.
- Feedback: a part calls `api.emit('heatW', watts)`. `step` runs in the 10.2 ms check with a first-order model. A heater makes the temperature go up. A fan makes it go down. A lamp adds light to near sensors. A pump changes soil moisture.
- `lib/ui/world.js`: a panel with the scene list, sliders, the day curve and a small graph.

**Accept**
- A thermostat demo holds 30 °C ± 1 °C with a heater and a relay.
- The lesson tests pass.

**Risk**
- Users can mix up local and world values. The slider always names its source.

### M5. Real compiler and real board
**Work**
- Done: the user approved arduino-cli 1.6.1 and the AVR core 1.8.8. Both are installed and compile a sketch. Ask again before the install of Arduino libraries.
- `lib/server/build.ts`: `build(code) -> { status, hex?, flash?, ram?, lines?, diagnostics }`. It runs `arduino-cli compile --fqbn arduino:avr:uno` in a temporary directory, with the present include check and the limit of 4 jobs.
- `app/api/build`, `app/api/boards`, `app/api/upload`.
- Add `avr8js` 0.21.1 (MIT). It is the only maintained AVR core in JavaScript.
- `lib/engine/avr/core.js`: `AS.AvrProgram(hex, io)` gives `{ init, setup, loop }` generators, so the scheduler does not change. The loop runs the CPU until `cycles / 16 >= R.lim`, sets `R.us`, and yields.

| Chip function | Connection |
|---|---|
| Port write | `circuit.setMode`, `circuit.setPin` |
| Pin input | New `circuit.onLevel(i, level, t)` calls `port.setPin`. The chip does INT and PCINT. |
| ADC | `circuit.readVolts` |
| USART | `sim.serialOut`, `serialSend` |
| TWI, SPI | Bus callbacks call the byte-level device |
| Timers | PWM, tone, servo and `pulseIn` need no code |

- The code bar shows a mode switch and a chip: `Simulator` or `Real chip: avr-gcc 7.3.0, 1,024 of 32,256 bytes`. Step, variables and lesson checks are available only in `Simulator`. The switch says this.
- Line breakpoints in real mode from the line table of the `.elf` file. This is a later step.
- Upload: `arduino-cli board list`, then a dialog with the port and the board name. The user must confirm each upload. The text tells the user to disconnect motors first.
- Fixtures: commit `.hex` files in `tests/fixtures/hex/` with their sketch and tool versions. The runner has no toolchain.

**Accept**
- The fixtures for blink, PWM, serial echo, LCD, NeoPixel, DHT and servo give the same part state in the two engines.
- With no toolchain, the app shows `Simulator` and no error.

**Risk**
- Speed. Show the speed in percent (`sim.rate` exists).
- A NeoPixel bit makes 2 solver events. Let a `proto` decoder read edges without a solve when the net has one driver.

### M6. 3D bench
**Work**
- Add `three` 0.188.0 (MIT). Load it only when the user opens the 3D view.
- `lib/ui/three/bench.js`: `AS.Bench(app, root)` with `render()`, `frame()`, `reveal(ref)`, `destroy()`. This is the same surface that the app uses on `Workspace`.
- The layout has a switch: Flat, 3D, Both.
- In 3D a user can:
  - turn, move and zoom the view,
  - run the sketch,
  - push buttons, turn knobs and move switches,
  - move meter probes between marked points,
  - read hover cards (a ray test, then the same `AS.info.of`),
  - select a part.
- In 3D a user cannot make wires or place parts. A step of the guide that needs an edit changes the view to Flat and says why.
- Scene: bench plane, boards, parts, wires, probes, effects.
- Light: one sun, one sky light and the procedural `RoomEnvironment`. No file download.
- `lib/ui/three/kit.js` gives `leg`, `box`, `cyl`, `dip(n)`, `header(n)`, `dome`, `label(text)`, `decal(svg)`. A `model(part, kit)` in the part file uses only the kit, so the engine does not import three.
- A part with no model gets a box with its flat drawing on the top side. Thus each part has a 3D form from the first day.
- The Uno is the board outline as an extruded shape, with its flat drawing as the print.
- A wire is a `TubeGeometry` on a Catmull-Rom curve through its corners. The arc height increases with the length.
- Live state comes from the same `P.st`:
  - LED: emissive colour and a glow sprite.
  - Motor: shaft angle.
  - Servo: arm angle.
  - LCD and OLED: a canvas texture.
  - Seven-segment display: emissive segments.
  - Burned part: dark material and smoke sprites.
- Budget: 60 frames each second with 60 parts and 100 wires on an integrated GPU. Not more than 150 draw calls (instanced holes and pins). Pixel ratio 2 at most. Shadows only in the "High" setting. Draw only when the simulation or the camera changes.
- Fallback: with no WebGL, or after a lost context, the switch is disabled and a text gives the cause.
- Keyboard: arrows turn the view, Tab goes through a hidden list of the parts, Enter operates a part.
- Touch: 1 finger turns, 2 fingers move and zoom, a tap opens the card.
- Also make the flat drawings more realistic: shadows, metal legs, labels of real parts.

**Accept**
- An e2e test opens 3D for 3 examples and reads a non-empty canvas.
- A unit test gives a model or the fallback for each kind.

**Risk**
- The model work has no end. P1 parts get a model. The others keep the fallback.

### M7. Course
**Work**
- Lessons 27 to 72 of `docs/COURSE.md`, in level order, with the P2 parts that they need.
- New check helpers: `h.env(q, v)`, `h.display(id)`, `h.meter(id)`, `h.current(wireId)`, `h.world`.
- Each lesson has a solution, and the test runs it.
- Level 8 has a final project with a document template.

**Accept**
- Each lesson solution passes its checks in `Simulator` mode.

**Risk**
- Text volume. Write 6 lessons, then review the STE rules, then continue.

### M8. Release
**Work**
- P3 parts.
- `scripts/media.mjs`: Playwright against the local server, with a fixed view of 1440 × 900. It makes 6 PNG files (400 kB each at most) and 5 GIF files with `ffmpeg` (800 px, 12 frames each second, 8 s and 3 MB at most).
- README: start, features with media, the two engines, the real board flow, limits.
- The user sends the commits to https://github.com/arbindpd96/arduino-robotics-simulator-lab. Claude does not do this.

## 4. Largest risks
1. Scope. The order above puts value first. Stop after any milestone and the app is complete.
2. Two engines must agree. The fixtures of M5 compare them.
3. The solver additions of M2 can move lesson results.
