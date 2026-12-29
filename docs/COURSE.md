# Course

The plan has 72 lessons. "L" gives the present lesson that stays. The projects are at the end of this file. A check reads the electrical result, not one exact solution.

| # | Title | New idea | Main parts | Type | Check |
|---|---|---|---|---|---|
| **1 Start** | | | | | |
| 1 | Blink the LED on the board (L01) | Sketch, upload | uno | light | Period of pin 13 |
| 2 | Your first circuit (L02) | Breadboard, resistor | led | light | LED current 5 to 20 mA |
| 3 | Measure it | Multimeter: volts, continuity | multimeter (tool) | instrument | Meter shows 5 V ± 0.1 |
| 4 | Traffic light (L03) | Sequence | 3 led | light | Order of 3 pins |
| 5 | Talk to your board (L04) | Serial | uno | communication | Serial text |
| 6 | Read a push button (L05) | Input, pull-up | button | home | LED follows the button |
| 7 | Door bell | Active buzzer | buzzer-active | sound | Buzzer on while pushed |
| 8 | Dice | Random numbers | 7 led | game | 1 to 6, all values occur |
| **2 Signals** | | | | | |
| 9 | Turn a knob (L06) | Analog input | pot | instrument | Serial value follows |
| 10 | Fade an LED (L07) | PWM | led | light | Duty goes up and down |
| 11 | See PWM | Oscilloscope | scope | instrument | Scope reads 490 Hz |
| 12 | A knob for brightness (L08) | map() | pot, led | light | Duty follows the knob |
| 13 | Night light (L09) | Voltage divider | ldr | home | LED on below 50 lux |
| 14 | Thermometer (L10) | Sensor formula | tmp36 | weather | Serial °C ± 1 |
| 15 | Color mixer (L11) | RGB | rgb, 3 pot | light | 3 duties follow |
| 16 | Play a melody (L12) | tone(), arrays | buzzer | sound | Note order |
| 17 | Ohm's law | Current in series | multimeter (tool), resistor | instrument | Meter mA ± 5 % |
| 18 | Light bar meter | Thresholds | led-bar10, pot | instrument | Number of LEDs on |
| **3 Motion and display** | | | | | |
| 19 | Move a servo (L13) | Servo library | servo | robot | Arm angle |
| 20 | A motor and a transistor (L14) | Switch a load, diode | motor, npn | power | Motor turns, no pin above 40 mA |
| 21 | Measure a distance (L15) | Pulse time | sonar | instrument | Serial cm ± 1 |
| 22 | Show text on an LCD (L16) | I2C | lcd | instrument | Display text |
| 23 | Relay and lamp | Isolation | relay-module, lamp12 | home | Lamp on, coil current not from the pin |
| 24 | Step by step | Stepper motor | stepper, uln2003 | robot | 2048 steps, 1 turn |
| 25 | Keypad lock | Matrix scan | keypad4x4, servo | home | Opens only with the code |
| 26 | Joystick pointer | 2 axes | joystick, max7219 | game | Dot follows the stick |
| 27 | Small screen | Pixel display | oled | instrument | Pixel count of a shape |
| 28 | Count on 4 digits | Display driver | seg7x4 | instrument | Display number |
| **4 Sensors and the world** | | | | | |
| 29 | Weather station | Environment panel | dht22, lcd | weather | Display equals the world |
| 30 | Motion alarm | Sensor module | pir, buzzer | home | Alarm in 1 s after motion |
| 31 | Plant care | Threshold with hysteresis | soil, pump, nmos | home | Soil stays at 40 to 60 % |
| 32 | Gas alarm | Analog and digital outputs | mq2 | home | Alarm above the limit |
| 33 | Clap switch | Sound events | sound, relay-module | home | 2 claps change the lamp |
| 34 | Thermostat | Feedback in the world | thermistor, heater, fan5 | home | 30 °C ± 1 for 60 s |
| 35 | Real time clock | Time data | ds3231, seg7x4 | instrument | Display time |
| 36 | Remote control | Infrared codes | ir-receiver | communication | Each key gives its action |
| 37 | Tilt and angle | Accelerometer | mpu6050, servo | robot | Arm follows the tilt |
| 38 | Parking sensor | Sensor to sound | sonar, buzzer | home | Beep rate follows the distance |
| **5 Code design** | | | | | |
| 39 | Many tasks at the same time (L17) | millis(), no delay | 2 led | light | 2 different periods |
| 40 | Count button presses (L18) | Debounce | button | game | Count equals presses |
| 41 | State machine (L19) | States and events | 3 led, button | home | State order |
| 42 | Interrupts (L20) | ISR, volatile | button | instrument | No lost press |
| 43 | Eight LEDs with three pins (L21) | Shift register | 74hc595 | light | 8 outputs |
| 44 | Show numbers (L22) | Segments, tables | seg7 | instrument | Digit shape |
| 45 | Write your own class (L23) | Classes | 2 led | light | 2 objects, 2 periods |
| 46 | Knob with clicks | Encoder, interrupt | encoder, oled | instrument | Count with no lost step |
| 47 | Menu system | Input and display design | encoder, oled | instrument | Each menu path |
| 48 | Reaction game | Timing, score in EEPROM | button, lcd | game | Best time stays after reset |
| **6 Communication** | | | | | |
| 49 | Read 8 switches | Shift in | 74hc165, dip4 | instrument | Byte equals switches |
| 50 | I2C scanner | Addresses, pull-ups | lcd, ds3231, logic8 | communication | Finds all addresses |
| 51 | SPI display | SPI bus | max7219 | light | Scroll text |
| 52 | Serial protocol | Parser, checksum | uno | communication | Bad frames rejected |
| 53 | Phone control | Bluetooth UART | hc05, rgb | communication | Colour follows the command |
| 54 | Card entry | RFID | rc522, servo | home | Opens only for known cards |
| 55 | One wire, many sensors | Device addresses | 3 ds18b20 | weather | 3 correct values |
| 56 | Data logger | Time stamp, file | ds3231, sd-card | instrument | File lines are correct |
| **7 Robots** | | | | | |
| 57 | Drive a robot (L24) | H-bridge | robot | robot | Path shape |
| 58 | Avoid obstacles (L25) | Sense and act | robot | robot | No collision in 60 s |
| 59 | Follow a line (L26) | Control loop | robot | robot | Completes the lap |
| 60 | Speed control | Encoder, closed loop | gear-motor-enc, l298n | robot | Speed ± 5 % under load |
| 61 | PID line follower | PID | robot | robot | Lap time below a limit |
| 62 | Robot arm | Many servos, smooth motion | robot-arm, joystick | robot | Reaches 3 points |
| 63 | Balance a beam | PID with an angle | mpu6050, servo | robot | Level within 2° |
| 64 | Maze robot | Plan and memory | robot | robot | Finds the exit |
| **8 Professional** | | | | | |
| 65 | Read a datasheet | Limits, level shift | nmos, lamp12, multimeter (tool) | power | No part above its limit |
| 66 | Power budget | Current of each part | psu, multimeter (tool) | power | Total below 400 mA, report filled |
| 67 | Noise and decoupling | Capacitors, supply drop | motor, capacitor, scope | power | Ripple below 100 mV |
| 68 | Clean analog | Averaging, reference, op-amp | opamp, thermistor | instrument | Noise below 2 counts |
| 69 | Watchdog and safe states | Recovery from a hang | relay-module | home | Output is off 2 s after a hang |
| 70 | Sleep and battery life | Sleep modes | battery-4aa, pir | power | Mean current below 1 mA |
| 71 | EEPROM wear and settings | Write only on change, checksum | encoder, oled | instrument | Below 10 writes in the test |
| 72 | Final project: greenhouse controller | Design, test of code, document | dht22, soil, pump, fan5, heater, oled, ds3231 | home | 24 h scene in limits, test sketch passes, document complete |

- Difficulty is equal to the level number.
- After project 72 the learner builds one project on a real Uno with the upload flow.

## Projects

The 16 projects are ready. A learner starts them after the lessons in `needs`. Each stage has a check.

| Level | Project | The machine | Stages | Hours |
|---|---|---|---|---|
| 1 Maker | Reaction game (`reaction`) | Two players wait for a light. The faster player gets the point. | 5 | 1 |
| 1 Maker | Mood lamp (`mood`) | A lamp with a knob, a button for the mode, and a light sensor for the night. | 4 | 1.5 |
| 1 Maker | Memory game (`memory`) | Four lights show a pattern. The player repeats it, and each round adds one light. | 4 | 2 |
| 1 Maker | Plant guard (`plant`) | It measures the water in the soil. A light and a sound tell you when the plant is dry. | 4 | 1.5 |
| 2 Builder | Parking sensor (`parking`) | The nearer the wall is, the faster the beep and the more red pixels show. | 4 | 2 |
| 2 Builder | Safe with a code (`safe`) | Turn the knob to three secret numbers. The correct code opens the lock. | 4 | 2.5 |
| 2 Builder | Alarm clock (`clock`) | A clock that you can set. At the alarm time it plays a melody. | 4 | 3 |
| 2 Builder | Smart fan (`fan`) | You set a temperature with a knob. The fan starts when the room is warmer. | 4 | 2.5 |
| 3 Inventor | Radar (`radar`) | A distance sensor turns from side to side. It finds an object and points at it. | 5 | 3 |
| 3 Inventor | Line racer (`racer`) | The robot follows the race track smoothly and fast. You tune it with a plot. | 5 | 3 |
| 3 Inventor | Maze robot (`maze`) | The robot finds the way out of a maze that it did not see before. | 5 | 4 |
| 3 Inventor | Lift with three floors (`lift`) | Three call buttons move a cabin. The lift goes to the floors in a good order. | 5 | 4 |
| 4 Engineer | Data logger (`logger`) | A station measures on time, keeps the last values and obeys text commands. | 5 | 5 |
| 4 Engineer | Car with speed control (`square`) | The car holds its speed, drives exact distances and obeys drive commands. | 5 | 6 |
| 4 Engineer | Robot arm that learns (`arm`) | You show the arm some positions with three knobs. Then it repeats the movement alone. | 5 | 5 |
| 4 Engineer | Warehouse robot (`store`) | You send an order. The robot drives to the correct shelf, comes back and reports. | 5 | 6 |
