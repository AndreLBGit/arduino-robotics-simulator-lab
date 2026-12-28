<div align="center">

<a href="https://arduino-robotics-simulator-lab.vercel.app"><img src="docs/media/banner.png" alt="A yellow robot follows the black USB cable of an Arduino Uno. A breadboard with a red LED and a display are connected to the Uno. Text: Learn robotics. No robot needed." width="100%"></a>

# Arduino robotics simulator lab

**Learn Arduino and robotics in your browser. You do not need a board.**

Connect the parts, write the sketch, run it and find the errors.<br>
When it works, build the same circuit and send the sketch to a real Uno.

### ▶ [Open the simulator](https://arduino-robotics-simulator-lab.vercel.app)

No install and no account. It is free.

[First lesson](https://arduino-robotics-simulator-lab.vercel.app/lesson/1) · [Projects](https://arduino-robotics-simulator-lab.vercel.app/#projects) · [Robot challenges](https://arduino-robotics-simulator-lab.vercel.app/#challenges) · [Lessons](#lessons) · [Real Uno](#send-your-sketch-to-a-real-uno) · [Parts](#parts) · [Limits](#different-from-a-real-board) · [Help to build it](#help-to-build-it)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/workbench-dark.png">
  <img src="docs/media/workbench-light.png" alt="A weather station: a DHT11 sensor and an LCD on an Arduino Uno, with the sketch and the plotter" width="100%">
</picture>

</div>

## Use it online

1. Open <https://arduino-robotics-simulator-lab.vercel.app> on a computer with a mouse.
2. Click **Start lesson 1**.

The website saves your projects in your browser only.

### Continue on a different computer

1. Click **Save**. You get a file with the circuit, the wires, the sketch and your place in the lesson.
2. Open the website on the other computer and click **Continue from a file**. You can also drag the file onto the page.

The work starts at the same point. You can also send the file to a friend.

The website counts page visits with Vercel Web Analytics. It uses no cookies, and it never sends your project. A copy on your own computer counts nothing.

## Start on your own computer

This part is optional. Use it if you want to work without internet or change the code. Do these steps one time.

### 1. Install the tools

| Tool | Why | Where |
|---|---|---|
| **Node.js 24** or later | It runs the app | [nodejs.org](https://nodejs.org) |
| **Google Chrome** | It shows the app | [google.com/chrome](https://www.google.com/chrome) |
| **Git** (optional) | It gets the project and its updates | [git-scm.com](https://git-scm.com/downloads) |

You also need 1 GB of free disk space. You need the internet only for the installation.

Then open a terminal:

- **Windows:** Open the Start menu, type `cmd` and press Enter.
- **macOS:** Press `⌘ Space`, type `Terminal` and press Enter.
- **Linux:** Press `Ctrl Alt T`.

Type this command and press Enter:

```bash
node --version
```

The number must start with `v24` or higher.

### 2. Get the project

**With Git:** type these two commands.

```bash
git clone https://github.com/arbindpd96/arduino-robotics-simulator-lab.git
cd arduino-robotics-simulator-lab
```

**Without Git:** [download the ZIP file](https://github.com/arbindpd96/arduino-robotics-simulator-lab/archive/refs/heads/main.zip) and unpack it. Type `cd` and a space, drag the unpacked folder into the terminal, and press Enter.

### 3. Install the packages

```bash
npm ci
```

Wait until you see `added … packages`. You can ignore the lines with `warn deprecated`.

### 4. Start the app

```bash
npm run dev
```

Wait until you see `✓ Ready`. Then open **http://localhost:3000** in Chrome and click **Start lesson 1**.

Keep the terminal open while you use the app.

### Stop, start again and update

| You want to | Do this |
|---|---|
| Stop the app | Press `Ctrl C` in the terminal |
| Start it again | Open a terminal, go to the project folder with `cd`, and type `npm run dev` |
| Get the newest version | Stop the app. Type `git pull`, then `npm ci`, then `npm run dev` |

Your projects stay in the `data` folder on your computer. The app has no account.

### If something does not work

| You see | Do this |
|---|---|
| `node` or `npm` is not found or not recognized | Install Node.js. Then close the terminal and open a new one. |
| `npm.ps1 cannot be loaded` (Windows) | Use the program `cmd`, not PowerShell. |
| `Unsupported engine` | Your Node.js is too old. Install version 24 or later. |
| `npm ci` cannot find `package-lock.json`, or `npm` cannot find `package.json` | You are in the wrong folder. Use `cd` to go to the project folder. |
| `Port 3000 is in use` | Open the address that the terminal shows, for example http://localhost:3001. |
| The browser cannot open the page | Look at the terminal. The app must run and show `✓ Ready`. |

Tests run on macOS and Linux. A contributor did the install steps and lessons 1 and 2 on Windows 11. If you have a problem, write it in [Issues](https://github.com/arbindpd96/arduino-robotics-simulator-lab/issues).

<details>
<summary>Optional: a second check of your sketch</summary>

The app can also check your sketch with a C++ compiler on your computer. It works without this compiler.

- **macOS:** `xcode-select --install`
- **Ubuntu or Debian:** `sudo apt install g++`

</details>

## See it work

### Build a circuit with a guide

Drag a part near its mark. It moves into the correct holes. Then drag the wires and click **Run**.

![A mouse drags an LED, a resistor and two wires to their marks. The LED blinks.](docs/media/guided-wiring.gif)

### Learn what each port does

Point at a port, a hole or a part. A card tells you what it does and shows its voltage. On a phone, use the **Explain** button.

![Cards explain pin 3, the chip, the USB port and the 5V port of the Uno](docs/media/hover-cards.gif)

### Find an error in your sketch

Click a line number to stop there. Press the button on the breadboard. Then do one line at a time and read each variable.

![The sketch stops at a line after a button press. The Variables tab shows the values.](docs/media/debug.gif)

### Design on a large canvas

Use the layout **Canvas** for a large circuit. Drag a frame around some parts to move, copy or duplicate them together. Add notes to explain your circuit.

![The layout Canvas: the parts are at the left, two parts are selected, and a note explains the sensor](docs/media/canvas.png)

### Program a robot

The robot car has motors, a distance sensor and three line sensors. Your sketch controls it.

![A robot car follows a black line in the robot area](docs/media/robot.gif)

### Win a robot challenge

Park the robot, win a line race, find the way out of a maze or clean a room. The app measures your result and gives you up to three stars.

![The maze challenge: the robot looks for the way with its distance sensor](docs/media/challenge.gif)

### Look it up

Click **Look it up** and type a function, a sign or a plain word such as `wait`. Each of the 69 entries has a short text and an example. One click puts the example into your sketch.

### Share your project

Click **File**, then **Share with a link**. The link has the full circuit and the sketch in it. You need no account.

### Build it for real

The app makes a parts list and a list of each connection, with a box to mark.

![A list of the parts and wires for a real weather station](docs/media/build-for-real.png)

## Lessons

There are 26 lessons. You start with one LED. You finish with a robot that follows a line.

| Level | You make | You learn |
|---|---|---|
| **1. Start** | Blink, first circuit, traffic light, push button | Breadboard, resistor, `digitalWrite()`, `digitalRead()`, Serial Monitor |
| **2. Signals** | Knob, night light, thermometer, color mixer, melody | `analogRead()`, PWM, voltage divider, `map()`, `tone()` |
| **3. Motion and display** | Servo, motor, distance meter, LCD | Libraries, transistor, diode, I2C |
| **4. Intermediate code** | Button counter, traffic light with states, 8 LEDs on 3 pins | `millis()`, debounce, state machine, interrupts, classes |
| **5. Robots** | Drive, avoid obstacles, follow a line | Motor driver, sensors, control loop |

Each step gets a tick when your circuit and your sketch work. The check reads the electrical result, so you can use your own solution.

There are also 16 small examples to open and change.

## Projects

After the lessons you make your own machines. A project has four or five stages. The text says what the machine must do, and you decide how. The simulator checks each stage.

| Level | Projects | Time |
|---|---|---|
| **1. Maker** | Reaction game, mood lamp, memory game, plant guard | 1 to 2 hours each |
| **2. Builder** | Parking sensor, safe with a code, alarm clock, smart fan | 2 to 3 hours each |
| **3. Inventor** | Radar, line racer with a PD controller, maze robot, lift with three floors | 3 to 4 hours each |
| **4. Engineer** | Data logger, car with speed control, robot arm that learns, warehouse robot | 5 to 6 hours each |

## Send your sketch to a real Uno

![The panel Send to my Uno: the board is connected, the circuit is correct and the sketch runs on the real Uno](docs/media/real-uno.png)

| Function | Website | Your own copy |
|---|---|---|
| Parts list, wire list and circuit check | Yes | Yes |
| Wire test: a small sketch tries each part and tells you what to look at | File for the Arduino IDE | One click |
| Send the sketch to the Uno | With the Arduino IDE | One click |
| Text and plot of the real Uno beside the simulator | Yes | Yes |

You need Chrome or Edge on a computer. A phone cannot connect to the Uno.

**To send with one click**, start the app [on your own computer](#start-on-your-own-computer). Then do this one time:

1. Install [arduino-cli](https://arduino.github.io/arduino-cli/latest/installation/), the official Arduino compiler.
2. Install the files for the Uno:

   ```bash
   arduino-cli core update-index
   arduino-cli core install arduino:avr
   ```

3. Start the app again. Connect the Uno with a USB data cable and click **Send to my Uno**.

If a sketch needs a library, the app shows the command that installs it.

> This function is new. Its tests use a simulated board and the real Arduino compiler. If your board does not work, open an [issue](https://github.com/arbindpd96/arduino-robotics-simulator-lab/issues).

## Parts

| Group | Parts |
|---|---|
| **Boards** | Arduino Uno, breadboard (400 and 830 holes) |
| **Basic** | Resistor, capacitor, diode, NPN transistor, battery |
| **Input** | Push button, slide switch, keypad 4x4, potentiometer, joystick, light, temperature (TMP36 and LM35), motion, soil, DHT11 and distance sensors, clock (DS3231), IR receiver with remote control |
| **Output** | LED, RGB LED, 7-segment display, buzzer, relay module, LCD 16x2, OLED display 128x64, NeoPixel strip |
| **Motion** | Servo motor, stepper motor with driver board, DC motor, L293D motor driver, robot car |
| **Chips** | 74HC595 shift register |

**Libraries:** `Servo`, `Wire`, `LiquidCrystal_I2C`, `Adafruit_SSD1306`, `Adafruit_GFX`, `Adafruit_NeoPixel`, `DHT`, `Keypad`, `Stepper`, `RTClib`, `IRremote`, `EEPROM`.

**Tools:** voltmeter, plotter, pin scope, Serial Monitor, breakpoints, a variable view and slow motion up to 1/1000 speed.

## How it works

```mermaid
flowchart LR
  A[Your sketch] --> B[C++ compiler for the simulator]
  B --> C[Virtual Uno<br>time in microseconds]
  C <--> D[Circuit solver<br>voltage and current]
  D <--> E[Parts<br>LED, motor, sensor]
  A -.-> F[C++ compiler on your computer<br>second check, optional]
```

- **The circuit is real math.** The solver calculates the voltage and current of each part. An LED without a resistor gets too much current, and the app tells you.
- **The time is real.** The virtual Uno runs at the speed of your clock.
- **The numbers are real.** `int` has 16 bits, so `1000 * 60` gives -5536, as on the Uno.
- **A second compiler checks your sketch.** If your computer has `clang++` or `g++`, the app shows its messages in the Problems tab.

## Different from a real board

The simulator helps you learn. It does not replace the test on a real board.

| Simulator | Real Uno |
|---|---|
| Too much current shows a problem. The pin continues to work. | The pin can break. |
| An array index that is too large stops the sketch. | The sketch continues with wrong data. |
| `analogRead()` is almost ideal. | It has more noise. |
| The time of each line is an estimate. | The time is exact. |
| I2C, NeoPixel and DHT send a complete message at one time. | They send each bit. |

These C++ features do not work yet: templates, lambdas, `new` and `delete`, inheritance, `long long`, exceptions and direct registers such as `PORTB`.

## What comes next

These functions are not ready. The [plan](docs/PLAN.md) and the [status](docs/STATUS.md) show the progress.

- More than 100 new parts ([list](docs/CATALOGUE.md))
- A multimeter with probes, an oscilloscope and a bench supply
- A 3D view of the bench
- An environment with temperature, light and gas for all parts
- The program of the official Arduino compiler inside the simulator
- More lessons, 72 in total ([list](docs/COURSE.md))
- Raspberry Pi

## Help to build it

Beginners are welcome. The [guide for contributors](CONTRIBUTING.md) shows each step, and the label [good first issue](https://github.com/arbindpd96/arduino-robotics-simulator-lab/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) has small tasks.

Thank you to all [contributors](https://github.com/arbindpd96/arduino-robotics-simulator-lab/graphs/contributors). The first two were [@TaichungLester](https://github.com/TaichungLester) (parking sensor) and [@Mohamedajab](https://github.com/Mohamedajab) (Windows).

| Branch | Content |
|---|---|
| `main` | The stable version. Students use this branch. Each version has a [release](https://github.com/arbindpd96/arduino-robotics-simulator-lab/releases). |
| `staging` | New work for the next version. Send your pull request to this branch. |

| Command | Function |
|---|---|
| `npm run dev` | Starts the app |
| `npm run verify` | Does all checks: format, lint, types, tests, sketches and build |
| `npm test` | Runs the unit tests |
| `node scripts/smoke.mjs` | Uses the running app in Google Chrome with a mouse and a finger |
| `node scripts/media.mjs` | Makes the pictures of this page again |

```text
app/          pages and server routes
components/   React parts of the pages
lib/engine/   compiler, virtual Uno, circuit solver, parts, lessons
lib/ui/       canvas, editor, panels
lib/board/    sends a program to a real Uno and reads its text
lib/server/   project storage, the second compiler and the build for a real Uno
tests/        unit tests
```

## License

[MIT](LICENSE). The heading font, Bricolage Grotesque, has the SIL Open Font License 1.1. Arduino is a trademark of Arduino SA. This project is independent and has no connection with Arduino SA.
