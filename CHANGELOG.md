# Changes

Each version has a tag on the `main` branch and a release on GitHub.

## Next version

- **Class mode for teachers.** On the page **Class mode** you make a link for a lesson, a project, a challenge, an example or your own circuit.
- **Check the work of a class on one page.** Select all files of your students at the same time. The page runs the checks again and shows a table. You can open each work, give a mark, write a note and save the table as CSV. Two students with the same name have two rows. The files, marks and notes stay in your browser.
- **Class tasks for students:** open the link of your teacher, write a first name or a nickname, and work. **Class task** at the top shows the task again.
- **Hand in** saves one file for the teacher. You can correct your work and hand in again.
- A class task has its own place. It never changes your own lessons and projects. **My work** shows your class tasks.
- A change from a started lesson to a new lesson does not stop the guide.
- **Class mode, the engine:** a teacher's task goes into a link, and a student's work goes into a file. The file also opens as a usual project.
- The simulator runs the checks of a lesson, project or challenge again on the work of a student. It does not trust the result in the file.
- A table of results for a spreadsheet, with no formulas in its cells
- File names keep all letters of languages such as Hindi.
- **Better checks:** a step now looks at the LEDs, the wires and the sound, not only at the pins of the Uno. This changes the lessons 2, 3, 5, 7, 8, 11, 17, 19, 21, 23 and 25 and seven projects. Your finished steps stay finished.
- A buzzer without a way to GND makes no sound, as on a real board.
- A project file with wrong values gives a message, and a sketch with a very large macro does not stop the page.

## 2.2.2

- The website has a file that lets Google Search Console confirm its owner. The app does not change.

## 2.2.1

- **A text for each lesson, project, challenge and example.** It is below the workbench, with the parts, the steps and related pages. Lessons and projects also have a list of words. Scroll down, or click **File**, then **About this page**.
- Each example page shows its sketch as text.
- Search engines can read each page without JavaScript. Titles use the words that a student types.
- The HTML of the home page is 44 % smaller. The drawings of the parts are now separate files, and the pictures have fewer sizes.

## 2.2.0

**Seven new parts, each with an example**

- **Joystick:** move the stick with the mouse or a finger, and push it to close its switch. The example moves a servo arm.
- **Relay module:** a small signal opens and closes a real contact. The example switches a fan.
- **Keypad 4x4:** press its 16 keys with the mouse, a finger or the keyboard. The example is a door lock with a code.
- **Stepper motor with its driver board:** one turn has 2048 steps. The example moves a pointer to the angle of a knob.
- **OLED display 128x64:** a small screen for text and shapes. The picture shows each pixel. The example draws a graph.
- **Clock DS3231:** it keeps the time with its own battery. You set the date and the time in its panel. The example is a clock with an alarm.
- **IR receiver with remote control:** press its 17 keys with the mouse, a finger or the keyboard. The example moves a robot arm.

**New libraries**

- `Keypad` for the keypad and `Stepper` for the stepper motor
- `Adafruit_SSD1306` and `Adafruit_GFX` for the OLED display, with the same pixels as the real libraries
- `RTClib` for the clock
- `IRremote` 4 for the IR receiver

**More help**

- **Test my wires** can test the new parts. Each new leg has a hover text.
- **Look it up** has 70 entries. Five of them are new and show the new libraries.
- The app tells you when a stepper motor loses steps. It also gives the reason.
- **A new README** with a moving picture, a gallery of all parts and a separate [install guide](https://github.com/arbindpd96/arduino-robotics-simulator-lab/blob/main/docs/INSTALL.md)

**Corrections**

- Data with `PROGMEM` uses no RAM, as on a real Uno.
- `__DATE__` and `__TIME__` work in each sketch.
- An unknown function name such as `toString` gives a clear message. Before, it could stop the compiler.
- `#include <SPI.h>` compiles. A sketch that uses the SPI bus gets a clear message, because the simulator does not have this bus.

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
