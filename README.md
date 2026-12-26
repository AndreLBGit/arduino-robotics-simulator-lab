# Arduino Uno simulator

Write a sketch, connect parts to an Arduino Uno, run it and find the errors. Then build the same circuit with real parts.

## Start

1. Double-click `index.html`. It opens in your browser.
2. Click **Start lesson 1**.

You do not install anything. It works without the internet. The browser saves your projects.

## Learn

There are 26 lessons in 5 levels. Do them in order. Each step gets a green tick when your circuit and sketch work.

The board shows you what to do:

- **This step** has only the parts and wires that you need now.
- Drag a part near its marked place. It moves into the correct holes.
- Drag from the **Start** mark to the **End** mark to make a wire.
- Click **Show me** to see the movement.
- A red mark shows a wrong wire. Click **Remove it**.
- In a challenge, click **Show me where** if you need the marks.

You can use other holes. The marks then follow your circuit.

| Level | You learn |
|---|---|
| 1 Start | Blink, first circuit, traffic light, Serial Monitor, push button |
| 2 Signals | Knob, PWM, `map()`, light and temperature sensors, color, melody |
| 3 Modules | Servo, motor with a transistor, distance sensor, LCD |
| 4 Better code | `millis()`, debounce, state machine, interrupts, shift register, classes |
| 5 Robots | Drive a robot, avoid obstacles, follow a line |

The **Examples** tab has 8 complete projects. The **Projects** tab has your own projects.

## Use

- **Add a part:** drag it from the list to the breadboard.
- **Add a wire:** drag from a pin to a hole, or click the two ends. Click an empty place to make a corner.
- **Change a part:** click it. Press R to turn it. Press Delete to remove it, or drag it to the parts list.
- **Run:** click Run. Click a push button, turn a knob or move a slider during the run.
- **Measure:** point at a hole to see its voltage. Use the voltmeter for two points.
- **Find errors:** open the Problems tab. Each problem has a cause and a fix.
- **Debug:** click a line number to stop there. Then use Step and look at the Variables tab.
- **See signals:** use the Plotter for numbers and the Scope for pins.
- **Build it for real:** get the parts list, each connection, the checks and the `.ino` file.

## What the simulator knows

- **Parts:** 26 parts, for example LEDs, sensors, motors, displays, chips and a robot car.
- **Libraries:** `Servo`, `Wire`, `LiquidCrystal_I2C`, `Adafruit_NeoPixel`, `DHT`, `EEPROM`.
- **Language:** functions, arrays, `struct`, `enum`, classes, `String`, pointers, references and interrupts.
- **Number sizes:** the same as on the Uno. `int` has 16 bits, so `1000 * 60` gives -5536.

These C++ features do not work: templates, lambdas, `new` and `delete`, inheritance, `long long`, `goto`, exceptions. Direct registers such as `PORTB` do not work.

## Different from a real board

| Simulator | Real Uno |
|---|---|
| An array index that is too large stops the sketch. | The sketch continues and can do strange things. |
| A local variable without a value is 0. | It has a random value. |
| Too much current shows a problem. The pin continues to work. | The pin can break. |
| A division by zero gives a warning. | You get a wrong number and no warning. |
| The time of each line is an estimate. | The time is exact. |
| `analogRead()` is almost ideal. | It has more noise. |
| I2C, NeoPixel and DHT send a complete message at one time. | They send each bit. |
| `String` never fills the memory. | Many `String` changes can fill the memory. |

Always read the checks in **Build it for real** before you connect USB.

## Tests

You need Node.js only for the tests.

- `node tests/run.js` runs all tests.
- `node tests/clang-check.js` checks all sketches with the clang compiler.
