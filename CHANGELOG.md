# Changes

Each version has a tag on the `main` branch and a release on GitHub.

## 2.2.0 (in work)

- **IR receiver with remote control:** press its 17 keys with the mouse, a finger or the keyboard. The library is `IRremote` 4.
- **New example:** a robot arm that you move with the remote control
- **New parts:** a joystick that you move with the mouse or a finger, and a relay module with a real contact
- **More new parts:** a keypad with 16 keys, and a stepper motor with its driver board
- **OLED display 128x64:** a small screen for text and shapes. The picture shows each pixel.
- **New libraries:** `Keypad` and `Stepper`
- **Libraries for the OLED display:** `Adafruit_SSD1306` and `Adafruit_GFX`, with the same pixels as the real libraries
- **New examples:** a joystick that moves a servo arm, a fan with a relay, a door lock with a code, and a stepper motor pointer
- **Clock DS3231:** a new part with a battery and the library `RTClib`. You set its date and time in its panel. The new example is a clock with an alarm.
- **New example for the OLED display:** a graph that follows a knob
- **OLED sketches from the internet:** `#include <SPI.h>`, `getTextBounds()` and `setFont()` work. A sketch that uses the SPI bus gets a clear message.
- **Compiler:** data with `PROGMEM` uses no RAM, as on a real Uno
- **A new README** with a moving picture, a gallery of all parts and a separate install guide

## 2.1.1

- Rules for a friendly project, a private form for security problems and a guide for the maintainer
- The guide for contributors shows what happens after you open a pull request

## 2.1.0

- **New example:** a parking distance sensor. The buzzer beeps faster when an object comes nearer. Thanks to @TaichungLester.
- **Windows:** text files keep the same line endings, so the format check passes. Thanks to @Mohamedajab.

## 2.0.0

- **A new design for each screen.** One step, one yellow mark, one proof. Each step says what to do, what you see and why it works.
- New texts for all 26 lessons. A click on a marked word explains it.
- **A new layout for phones**, with tabs for the lesson, the circuit and the sketch
- **16 projects in four levels**, with 73 stages: from a reaction game to a warehouse robot
- **Save and open:** a file keeps the circuit, the wires, the sketch and your place in the lesson. Continue on any computer.
- **Look it up:** a code guide with 65 entries, a search and examples that go into your sketch
- **Send to my Uno:** connect a real Uno, check the circuit, send the sketch and compare the two texts. The website uses the Arduino IDE for the send step. Your own copy sends with one click.
- **Test my wires:** a small sketch tries each real part
- Soil moisture sensor, wheel encoders for the robot, and a warehouse and a second maze for the robot

## 1.2.1

- The public website counts page visits without cookies. It never sends a project. A copy on your own computer counts nothing.

## 1.2.0

- A new home page. A robot runs a real sketch at the top, and the visitor changes its speed and its turn.
- A circuit that builds itself with the scroll. The visitor can remove the resistor and burn the LED.
- Films of the debugger, the pin cards and the plotter, in the light and the dark theme
- A list of all parts, a data sheet, the limits, and the places to get help
- A picture for each link to a lesson, a challenge or an example

## 1.1.1

- The simulator is online: https://arduino-robotics-simulator-lab.vercel.app
- A wide picture in the README, and a picture for each link to the website
- Titles, descriptions, a page list and structured data for search engines
- Questions and answers on the home page

## 1.1.0

- Four layouts: Learn, Build, Code and Canvas
- Selection of many items with a frame, copy, paste, duplicate and move
- Notes on the canvas and a small map
- The list of parts is at the left side in the layouts Build and Canvas
- Five robot challenges with a result and three stars: parking, line race, race track, maze and room cleaner
- A share link that has the full project in it
- LM35 temperature sensor
- The app works on a public website. Then the browser saves the projects.
- A guide for contributors

## 1.0.0

The first stable version.

- An Arduino Uno in the browser: circuit solver, compiler and time in microseconds
- 26 lessons with drag and drop, and 8 complete projects
- A debugger with breakpoints, a variable view and slow motion
- Serial Monitor, plotter, pin scope and voltmeter
- A robot car that drives in a small area
- Hover cards that explain each port, hole and part
- A parts list and a connection list to build the circuit with a real Uno
