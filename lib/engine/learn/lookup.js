// The code guide: a short entry for each function and each rule of the language.
// say: what it does. form: how to write it. code: an example. at: the place of the example in a sketch (top, setup or loop).
// pre: lines above setup() that the example needs. tags: other words for the search. bad: the same code with the mistake. lesson: the lesson that teaches it.
import AS from '../../as.js';

AS.lookup = (function () {
  const G = [];
  const group = (id, title, about, items) => G.push({ id, title, about, items });

  group('sketch', 'The sketch', 'The parts that each sketch has', [
    {
      id: 'setup',
      say: 'The code in setup() runs one time, when the board starts. Get your pins ready here.',
      form: 'void setup() { }',
      code: 'void setup() {\n  pinMode(13, OUTPUT);\n}\n\nvoid loop() {\n}',
      at: 'all',
      lesson: 'L01'
    },
    {
      id: 'loop',
      tags: ['repeat'],
      say: 'The code in loop() runs again and again, until you stop the board. Your main code goes here.',
      form: 'void loop() { }',
      code: 'void setup() {\n  pinMode(13, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(13, HIGH);\n  delay(500);\n  digitalWrite(13, LOW);\n  delay(500);\n}',
      at: 'all',
      lesson: 'L01'
    },
    {
      id: 'comment',
      title: '// comment',
      names: ['//', '/*'],
      say: 'A comment is a note for people. The board does not read the text after //.',
      form: '// your note',
      code: 'digitalWrite(13, HIGH);   // The LED is on now.',
      at: 'loop',
      lesson: 'L01'
    },
    {
      id: 'semicolon',
      title: '; at the end',
      names: [';'],
      say: 'Each instruction ends with a semicolon. It is like the full stop of a sentence.',
      form: 'instruction;',
      code: 'delay(1000);',
      at: 'loop',
      lesson: 'L01'
    },
    {
      id: 'braces',
      title: '{ } braces',
      names: ['{', '}'],
      say: 'Braces hold lines together as one block. Each { needs one }.',
      form: '{ lines }',
      code: 'if (digitalRead(2) == LOW) {\n  digitalWrite(13, HIGH);\n  delay(100);\n}',
      at: 'loop',
      lesson: 'L05'
    },
    {
      id: 'include',
      title: '#include',
      say: 'This line adds a library. A library is code that other people wrote for you.',
      form: '#include <Name.h>',
      code: '#include <Servo.h>',
      at: 'top',
      lesson: 'L13'
    }
  ]);

  group('pins', 'Pins', 'Switch parts on and read sensors', [
    {
      id: 'pinMode',
      say: 'Tells the board how you use a pin. OUTPUT sends power out. INPUT reads a value.',
      form: 'pinMode(pin, mode);',
      code: 'pinMode(8, OUTPUT);',
      at: 'setup',
      lesson: 'L01'
    },
    {
      id: 'digitalWrite',
      tags: ['led', 'light', 'blink', 'turn on', 'turn off'],
      say: 'Turns a pin on or off. HIGH is on (5 V). LOW is off (0 V).',
      form: 'digitalWrite(pin, value);',
      code: 'digitalWrite(8, HIGH);',
      at: 'loop',
      lesson: 'L01'
    },
    {
      id: 'digitalRead',
      tags: ['push button', 'switch', 'sensor'],
      say: 'Looks at a pin and tells you HIGH or LOW. Use it for a button.',
      form: 'digitalRead(pin)',
      code: 'if (digitalRead(2) == LOW) {\n  digitalWrite(13, HIGH);\n} else {\n  digitalWrite(13, LOW);\n}',
      at: 'loop',
      lesson: 'L05'
    },
    {
      id: 'analogRead',
      tags: ['knob', 'potentiometer', 'light sensor', 'voltage'],
      say: 'Measures a pin from A0 to A5. The answer is a number from 0 (0 V) to 1023 (5 V).',
      form: 'analogRead(pin)',
      code: 'int value = analogRead(A0);\nSerial.println(value);\ndelay(100);',
      at: 'loop',
      lesson: 'L06'
    },
    {
      id: 'analogWrite',
      tags: ['pwm', 'fade', 'brightness', 'motor speed'],
      say: 'Sets how strong a pin is, from 0 (off) to 255 (full). It works only on pins with a ~ mark.',
      form: 'analogWrite(pin, 0 to 255);',
      code: 'analogWrite(9, 128);   // half brightness',
      at: 'loop',
      lesson: 'L07'
    },
    {
      id: 'HIGH',
      title: 'HIGH and LOW',
      names: ['HIGH', 'LOW'],
      say: 'HIGH means on, with 5 V. LOW means off, with 0 V.',
      form: 'HIGH or LOW',
      code: 'digitalWrite(13, HIGH);\ndelay(500);\ndigitalWrite(13, LOW);\ndelay(500);',
      at: 'loop',
      lesson: 'L01'
    },
    {
      id: 'INPUT_PULLUP',
      say: 'Reads a button with no extra resistor. The pin is HIGH, and a press makes it LOW.',
      form: 'pinMode(pin, INPUT_PULLUP);',
      code: 'pinMode(2, INPUT_PULLUP);',
      at: 'setup',
      lesson: 'L05'
    },
    {
      id: 'LED_BUILTIN',
      say: 'The name of the pin with the small LED on the board. On the Uno it is pin 13.',
      form: 'LED_BUILTIN',
      code: 'digitalWrite(LED_BUILTIN, HIGH);',
      at: 'loop',
      lesson: 'L01'
    }
  ]);

  group('time', 'Time', 'Wait and measure time', [
    {
      id: 'delay',
      tags: ['blink', 'pause'],
      say: 'Waits. The number is in milliseconds, and 1000 is one second. The board does nothing else while it waits.',
      form: 'delay(milliseconds);',
      code: 'delay(1000);   // wait one second',
      at: 'loop',
      lesson: 'L01'
    },
    {
      id: 'millis',
      tags: ['timer', 'no delay'],
      say: 'Tells you the time since the start, in milliseconds. Use it to do two things at the same time.',
      form: 'millis()',
      pre: 'unsigned long last = 0;',
      code: 'if (millis() - last >= 500) {\n  last = millis();\n  Serial.println("Half a second");\n}',
      at: 'loop',
      lesson: 'L17'
    },
    {
      id: 'delayMicroseconds',
      say: 'Waits for a very short time. 1000 microseconds are one millisecond.',
      form: 'delayMicroseconds(microseconds);',
      code: 'digitalWrite(12, HIGH);\ndelayMicroseconds(10);\ndigitalWrite(12, LOW);',
      at: 'loop',
      lesson: 'L15'
    },
    {
      id: 'pulseIn',
      say: 'Measures how long a pin stays HIGH or LOW, in microseconds. The distance sensor needs it.',
      form: 'pulseIn(pin, HIGH)',
      code: 'long time = pulseIn(11, HIGH);\nSerial.println(time / 58);   // centimeters',
      at: 'loop',
      lesson: 'L15'
    }
  ]);

  group('serial', 'Show text', 'Send words and numbers to the Serial Monitor', [
    {
      id: 'Serial.begin',
      names: ['Serial', 'begin'],
      say: 'Starts the text connection to your computer. Write it one time in setup().',
      form: 'Serial.begin(9600);',
      code: 'Serial.begin(9600);',
      at: 'setup',
      lesson: 'L04'
    },
    {
      id: 'Serial.println',
      tags: ['monitor', 'text', 'debug'],
      names: ['println'],
      say: 'Shows a word or a number, then goes to a new line. Words need quotation marks.',
      form: 'Serial.println(value);',
      code: 'Serial.println("Hello");',
      at: 'loop',
      lesson: 'L04'
    },
    {
      id: 'Serial.print',
      names: ['print'],
      say: 'Shows a word or a number and stays on the same line.',
      form: 'Serial.print(value);',
      code: 'Serial.print("Light: ");\nSerial.println(analogRead(A1));',
      at: 'loop',
      lesson: 'L04'
    },
    {
      id: 'Serial.read',
      names: ['read', 'available'],
      say: 'Reads one letter that you typed in the Serial Monitor. Serial.available() tells you if a letter waits.',
      form: 'Serial.read()',
      code: 'if (Serial.available() > 0) {\n  char letter = Serial.read();\n  Serial.println(letter);\n}',
      at: 'loop'
    }
  ]);

  group('values', 'Variables', 'Boxes that hold a value', [
    {
      id: 'int',
      say: 'Makes a box with a name for a whole number, such as 5 or -20.',
      form: 'int name = value;',
      code: 'int count = 0;',
      at: 'top',
      lesson: 'L04'
    },
    {
      id: 'const',
      say: 'The value can never change. Use it to give a pin a name.',
      form: 'const int NAME = value;',
      code: 'const int RED = 10;',
      at: 'top',
      lesson: 'L03'
    },
    {
      id: 'float',
      say: 'A box for a number with a decimal point, such as 24.5.',
      form: 'float name = value;',
      code: 'float temperature = 24.5;',
      at: 'top',
      lesson: 'L10'
    },
    {
      id: 'bool',
      names: ['true', 'false', 'boolean'],
      say: 'A box with only two values: true (yes) or false (no).',
      form: 'bool name = true;',
      code: 'bool on = false;',
      at: 'top',
      lesson: 'L17'
    },
    {
      id: 'unsigned long',
      names: ['unsigned', 'long'],
      say: 'A box for very large whole numbers. Use it for the time from millis().',
      form: 'unsigned long name = 0;',
      code: 'unsigned long last = 0;',
      at: 'top',
      lesson: 'L15'
    },
    {
      id: 'byte',
      say: 'A small box for a number from 0 to 255. It has 8 bits.',
      form: 'byte name = value;',
      code: 'byte pattern = B00000101;',
      at: 'top',
      lesson: 'L21'
    },
    {
      id: 'char',
      say: 'A box for one letter. Use single quotation marks.',
      form: "char name = 'a';",
      code: "char letter = 'A';",
      at: 'top'
    },
    {
      id: 'String',
      say: 'A box for words. Use double quotation marks.',
      form: 'String name = "text";',
      code: 'String animal = "robot";',
      at: 'top'
    },
    {
      id: 'array',
      title: 'array [ ]',
      names: ['[', ']', 'sizeof'],
      say: 'A row of boxes with one name. The first box has the number 0.',
      form: 'int name[] = {1, 2, 3};',
      code: 'int notes[] = {262, 294, 330};',
      at: 'top',
      lesson: 'L12'
    }
  ]);

  group('decide', 'Decisions', 'Do something only if it is true', [
    {
      id: 'if',
      say: 'Runs the block only when the question in ( ) is true.',
      form: 'if (question) { }',
      code: 'if (analogRead(A1) < 400) {\n  digitalWrite(8, HIGH);\n}',
      at: 'loop',
      lesson: 'L05'
    },
    {
      id: 'else',
      say: 'Runs its block when the question of the if is not true.',
      form: 'if (question) { } else { }',
      code: 'if (digitalRead(2) == LOW) {\n  digitalWrite(13, HIGH);\n} else {\n  digitalWrite(13, LOW);\n}',
      at: 'loop',
      lesson: 'L05'
    },
    {
      id: 'else if',
      say: 'Asks a second question when the first one is not true.',
      form: 'if (a) { } else if (b) { } else { }',
      code: 'int light = analogRead(A1);\nif (light < 300) {\n  Serial.println("dark");\n} else if (light < 700) {\n  Serial.println("normal");\n} else {\n  Serial.println("bright");\n}',
      at: 'loop'
    },
    {
      id: 'compare',
      title: '==  !=  <  >',
      names: ['==', '!=', '<', '>', '<=', '>='],
      say: 'Compares two values. == means equal. != means not equal. < means smaller. > means larger.',
      form: 'a == b',
      code: 'int light = analogRead(A1);\nif (light > 500) {\n  Serial.println("bright");\n}',
      at: 'loop',
      lesson: 'L05'
    },
    {
      id: 'logic',
      title: '&&  ||  !',
      names: ['&&', '||', '!'],
      say: '&& means and. || means or. ! means not.',
      form: 'a && b',
      code: 'if (digitalRead(2) == LOW && analogRead(A1) < 400) {\n  Serial.println("pressed and dark");\n}',
      at: 'loop',
      lesson: 'L18'
    },
    {
      id: 'switch',
      names: ['case', 'default'],
      say: 'Selects one block from a list of cases. Write break at the end of each case.',
      form: 'switch (value) { case 1: break; }',
      pre: 'int number = 1;',
      code: 'switch (number) {\n  case 1:\n    Serial.println("one");\n    break;\n  case 2:\n    Serial.println("two");\n    break;\n}',
      at: 'loop',
      lesson: 'L19'
    },
    {
      id: 'enum',
      say: 'Makes a list of names. Use it to remember what your machine does now.',
      form: 'enum Name { A, B };',
      code: 'enum Light { GREEN, YELLOW, RED };\nLight state = GREEN;',
      at: 'top',
      lesson: 'L19'
    }
  ]);

  group('repeat', 'Repeat', 'Do the same lines many times', [
    {
      id: 'for',
      say: 'Repeats a block and counts. This example counts from 0 to 4, so it repeats 5 times.',
      form: 'for (start; as long as; step) { }',
      code: 'for (int i = 0; i < 5; i++) {\n  Serial.println(i);\n}',
      at: 'loop',
      lesson: 'L07'
    },
    {
      id: 'while',
      say: 'Repeats a block as long as the question is true.',
      form: 'while (question) { }',
      code: 'int angle = 0;\nwhile (angle < 90) {\n  angle++;\n  delay(10);\n}',
      at: 'loop',
      lesson: 'L13'
    },
    {
      id: 'break',
      say: 'Leaves a for loop, a while loop or a case at once.',
      form: 'break;',
      code: 'for (int i = 0; i < 100; i++) {\n  if (digitalRead(2) == LOW) {\n    break;\n  }\n  delay(10);\n}',
      at: 'loop',
      lesson: 'L19'
    }
  ]);

  group('functions', 'Your own functions', 'Give a group of lines a name', [
    {
      id: 'void',
      title: 'void name()',
      say: 'Makes your own instruction. Write its name later, and all of its lines run.',
      form: 'void name() { }',
      code: 'void flash() {\n  digitalWrite(13, HIGH);\n  delay(100);\n  digitalWrite(13, LOW);\n  delay(100);\n}',
      at: 'top',
      lesson: 'L11'
    },
    {
      id: 'parameter',
      title: 'values in ( )',
      say: 'Gives values to your function. They are new each time you use it.',
      form: 'void name(int a, int b) { }',
      code: 'void flash(int pin, int time) {\n  digitalWrite(pin, HIGH);\n  delay(time);\n  digitalWrite(pin, LOW);\n  delay(time);\n}',
      at: 'top',
      lesson: 'L11'
    },
    {
      id: 'return',
      say: 'Ends a function and gives an answer back.',
      form: 'return value;',
      code: 'int twice(int number) {\n  return number * 2;\n}',
      at: 'top',
      lesson: 'L15'
    },
    {
      id: 'class',
      names: ['public', 'private'],
      say: 'Puts variables and functions together in one plan. You can make many objects from it.',
      form: 'class Name { };',
      code: 'class Lamp {\n  public:\n    Lamp(int p) { pin = p; }\n    void begin() { pinMode(pin, OUTPUT); }\n    void on() { digitalWrite(pin, HIGH); }\n  private:\n    int pin;\n};',
      at: 'top',
      lesson: 'L23'
    }
  ]);

  group('numbers', 'Numbers', 'Calculate with values', [
    {
      id: 'math',
      title: '+  -  *  /  %',
      names: ['+', '-', '*', '/', '%'],
      say: 'Plus, minus, times and divide. % gives the rest: 7 % 3 is 1.',
      form: 'a + b',
      code: 'int sum = 4 + 3;\nint rest = 7 % 3;\nSerial.println(sum + rest);',
      at: 'loop',
      lesson: 'L22'
    },
    {
      id: '++',
      title: '++  and  +=',
      names: ['--', '+=', '-='],
      say: 'count++ adds 1. count += 5 adds 5. count-- takes 1 away.',
      form: 'name++;',
      pre: 'int count = 0;',
      code: 'count++;\nSerial.println(count);\ndelay(500);',
      at: 'loop',
      lesson: 'L04'
    },
    {
      id: 'map',
      tags: ['knob', 'range'],
      say: 'Changes a number from one range to a different range. Use it for a knob that controls a light.',
      form: 'map(value, from low, from high, to low, to high)',
      code: 'int bright = map(analogRead(A0), 0, 1023, 0, 255);\nanalogWrite(9, bright);',
      at: 'loop',
      lesson: 'L08'
    },
    {
      id: 'constrain',
      say: 'Keeps a number between two limits.',
      form: 'constrain(value, low, high)',
      code: 'int speed = constrain(analogRead(A0), 0, 255);\nanalogWrite(9, speed);',
      at: 'loop'
    },
    {
      id: 'random',
      tags: ['dice'],
      say: 'Gives a surprise number. random(1, 7) gives 1 to 6, like a dice.',
      form: 'random(first, end)',
      code: 'int dice = random(1, 7);\nSerial.println(dice);\ndelay(1000);',
      at: 'loop'
    }
  ]);

  group('parts', 'Parts and modules', 'Short examples for common parts', [
    {
      id: 'tone',
      tags: ['music', 'sound', 'melody', 'note'],
      say: 'Plays a note on a buzzer. A larger number is a higher note.',
      form: 'tone(pin, note);',
      code: 'tone(7, 440);\ndelay(300);\nnoTone(7);\ndelay(300);',
      at: 'loop',
      lesson: 'L12'
    },
    {
      id: 'noTone',
      say: 'Stops the note on the buzzer.',
      form: 'noTone(pin);',
      code: 'noTone(7);',
      at: 'loop',
      lesson: 'L12'
    },
    {
      id: 'Servo',
      tags: ['arm', 'motor', 'angle'],
      names: ['attach', 'write', 'Servo.h'],
      say: 'Turns the arm of a servo motor to an angle from 0 to 180 degrees.',
      form: 'Servo name;',
      code: '#include <Servo.h>\n\nServo arm;\n\nvoid setup() {\n  arm.attach(9);\n}\n\nvoid loop() {\n  arm.write(20);\n  delay(1000);\n  arm.write(160);\n  delay(1000);\n}',
      at: 'all',
      lesson: 'L13'
    },
    {
      id: 'Stepper',
      tags: ['motor', 'angle', 'turn', '28BYJ-48', 'ULN2003'],
      title: 'Stepper motor',
      names: ['Stepper', 'setSpeed', 'step', 'Stepper.h'],
      say: 'Turns a motor in small exact steps. 2048 steps make one full turn. Write the pins in the order IN1, IN3, IN2, IN4.',
      form: 'motor.step(steps);',
      code: '#include <Stepper.h>\n\nStepper motor(2048, 8, 10, 9, 11);\n\nvoid setup() {\n  motor.setSpeed(10);   // turns per minute\n}\n\nvoid loop() {\n  motor.step(512);      // a quarter turn\n  delay(500);\n  motor.step(-512);     // back\n  delay(500);\n}',
      at: 'all'
    },
    {
      id: 'Keypad',
      tags: ['keys', 'code', 'lock', 'matrix'],
      names: ['Keypad', 'getKey', 'waitForKey', 'makeKeymap', 'NO_KEY', 'Keypad.h'],
      say: 'Reads a keypad with 16 keys. getKey() gives the new key, or NO_KEY when there is no new key.',
      form: 'char key = pad.getKey();',
      code: "#include <Keypad.h>\n\nchar keys[4][4] = {\n  {'1', '2', '3', 'A'},\n  {'4', '5', '6', 'B'},\n  {'7', '8', '9', 'C'},\n  {'*', '0', '#', 'D'}\n};\nbyte rowPins[4] = {9, 8, 7, 6};\nbyte colPins[4] = {5, 4, 3, 2};\nKeypad pad = Keypad(makeKeymap(keys), rowPins, colPins, 4, 4);\n\nvoid setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  char key = pad.getKey();\n  if (key != NO_KEY) {\n    Serial.println(key);\n  }\n}",
      at: 'all'
    },
    {
      id: 'LCD',
      tags: ['screen', 'display', 'text'],
      title: 'LCD screen',
      names: ['LiquidCrystal_I2C', 'setCursor', 'backlight', 'init', 'clear'],
      say: 'Shows text on the LCD. It has 2 lines with 16 letters.',
      form: 'lcd.print(value);',
      code: '#include <LiquidCrystal_I2C.h>\n\nLiquidCrystal_I2C lcd(0x27, 16, 2);\n\nvoid setup() {\n  lcd.init();\n  lcd.backlight();\n  lcd.setCursor(0, 0);\n  lcd.print("Hello");\n}\n\nvoid loop() {\n}',
      at: 'all',
      lesson: 'L16'
    },
    {
      id: 'OLED',
      tags: ['screen', 'display', 'text', 'graph', 'pixel', 'shape', 'game'],
      title: 'OLED screen',
      names: [
        'Adafruit_SSD1306',
        'Adafruit_GFX',
        'drawPixel',
        'drawLine',
        'drawRect',
        'fillRect',
        'drawCircle',
        'fillCircle',
        'drawBitmap',
        'clearDisplay',
        'setTextSize',
        'setTextColor'
      ],
      say: 'Shows text and shapes on a screen with 128 x 64 pixels. Call display() to send the pixels.',
      form: 'display.drawLine(x0, y0, x1, y1, SSD1306_WHITE);',
      code: '#include <Wire.h>\n#include <Adafruit_GFX.h>\n#include <Adafruit_SSD1306.h>\n\nAdafruit_SSD1306 display(128, 64, &Wire, -1);\n\nvoid setup() {\n  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);\n  display.clearDisplay();\n  display.setTextColor(SSD1306_WHITE);\n  display.setCursor(0, 0);\n  display.print("Hello");\n  display.drawCircle(64, 40, 15, SSD1306_WHITE);\n  display.display();\n}\n\nvoid loop() {\n}',
      at: 'all'
    },
    {
      id: 'distance',
      tags: ['ultrasonic', 'robot', 'wall'],
      title: 'Distance sensor',
      names: ['HC-SR04', 'TRIG', 'ECHO'],
      say: 'Sends a sound and measures the time until it comes back. Divide the time by 58 to get centimeters.',
      form: 'long readDistance() { }',
      code: 'const int TRIG = 12;\nconst int ECHO = 11;\n\nlong readDistance() {\n  digitalWrite(TRIG, HIGH);\n  delayMicroseconds(10);\n  digitalWrite(TRIG, LOW);\n  return pulseIn(ECHO, HIGH) / 58;\n}\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(TRIG, OUTPUT);\n  pinMode(ECHO, INPUT);\n}\n\nvoid loop() {\n  Serial.println(readDistance());\n  delay(200);\n}',
      at: 'all',
      lesson: 'L15'
    },
    {
      id: 'DHT',
      tags: ['weather', 'heat'],
      title: 'Temperature and humidity',
      names: ['DHT', 'readTemperature', 'readHumidity', 'DHT11'],
      say: 'Reads the temperature and the humidity from a DHT11 sensor.',
      form: 'sensor.readTemperature()',
      code: '#include <DHT.h>\n\nDHT sensor(4, DHT11);\n\nvoid setup() {\n  Serial.begin(9600);\n  sensor.begin();\n}\n\nvoid loop() {\n  Serial.println(sensor.readTemperature());\n  delay(2000);\n}',
      at: 'all'
    },
    {
      id: 'clock',
      tags: ['time', 'date', 'alarm', 'rtc', 'hour'],
      title: 'Clock with date and time',
      names: ['RTClib', 'RTC_DS3231', 'DateTime', 'adjust', 'lostPower', 'unixtime', 'DS3231'],
      say: 'Reads the date and the time from a DS3231 clock. Set the clock one time with rtc.adjust().',
      form: 'DateTime now = rtc.now();',
      code: '#include <RTClib.h>\n\nRTC_DS3231 rtc;\n\nvoid setup() {\n  Serial.begin(9600);\n  rtc.begin();\n  if (rtc.lostPower()) {\n    rtc.adjust(DateTime(2026, 12, 28, 7, 30, 0));\n  }\n}\n\nvoid loop() {\n  DateTime now = rtc.now();\n  Serial.print(now.hour());\n  Serial.print(":");\n  Serial.println(now.minute());\n  delay(1000);\n}',
      at: 'all'
    },
    {
      id: 'IrReceiver',
      tags: ['infrared', 'remote control', 'ir', 'key'],
      title: 'IR remote control',
      names: ['IRremote', 'decode', 'resume', 'decodedIRData', 'command'],
      say: 'Reads the keys of a remote control. Each key has its own command number.',
      form: 'IrReceiver.decodedIRData.command',
      code: '#include <IRremote.hpp>\n\nvoid setup() {\n  Serial.begin(9600);\n  IrReceiver.begin(11);\n}\n\nvoid loop() {\n  if (IrReceiver.decode()) {\n    Serial.println(IrReceiver.decodedIRData.command, HEX);\n    IrReceiver.resume();   // Wait for the next key.\n  }\n}',
      at: 'all'
    },
    {
      id: 'strip',
      tags: ['neopixel', 'rainbow', 'rgb'],
      title: 'LED strip',
      names: ['Adafruit_NeoPixel', 'setPixelColor', 'show', 'Color'],
      say: 'Sets the color of each LED in a strip. Call show() to send the colors.',
      form: 'strip.setPixelColor(number, color);',
      code: '#include <Adafruit_NeoPixel.h>\n\nAdafruit_NeoPixel strip(8, 6, NEO_GRB + NEO_KHZ800);\n\nvoid setup() {\n  strip.begin();\n  strip.setPixelColor(0, strip.Color(255, 0, 0));\n  strip.show();\n}\n\nvoid loop() {\n}',
      at: 'all'
    },
    {
      id: 'shiftOut',
      tags: ['74HC595', 'chip'],
      say: 'Sends 8 bits to a chip, one after the other. The chip then controls 8 LEDs with 3 pins.',
      form: 'shiftOut(data pin, clock pin, MSBFIRST, value);',
      code: 'digitalWrite(12, LOW);\nshiftOut(11, 13, MSBFIRST, B00000101);\ndigitalWrite(12, HIGH);',
      at: 'loop',
      lesson: 'L21'
    },
    {
      id: 'motors',
      title: 'Robot motors',
      names: ['ENA', 'ENB', 'IN1', 'IN2', 'IN3', 'IN4'],
      tags: ['robot', 'car', 'drive', 'wheel', 'turn', 'motor'],
      say: 'Drives the two wheels of the robot. IN1 and IN2 set the direction. ENA sets the speed.',
      form: 'drive(left speed, right speed);',
      code: 'const int ENA = 5, IN1 = 7, IN2 = 8;\nconst int ENB = 6, IN3 = 9, IN4 = 10;\n\n// Speeds go from -255 (back) to 255 (forward).\nvoid drive(int left, int right) {\n  digitalWrite(IN1, left > 0);\n  digitalWrite(IN2, left < 0);\n  digitalWrite(IN3, right > 0);\n  digitalWrite(IN4, right < 0);\n  analogWrite(ENA, abs(left));\n  analogWrite(ENB, abs(right));\n}\n\nvoid setup() {\n  for (int pin = 5; pin <= 10; pin++) {\n    pinMode(pin, OUTPUT);\n  }\n  drive(150, 150);    // forward\n  delay(1000);\n  drive(150, -150);   // turn right\n  delay(400);\n  drive(0, 0);        // stop\n}\n\nvoid loop() {\n}',
      at: 'all',
      lesson: 'L24'
    },
    {
      id: 'attachInterrupt',
      tags: ['fast button'],
      names: ['digitalPinToInterrupt', 'FALLING', 'RISING', 'CHANGE', 'volatile'],
      say: 'Calls your function at once when a pin changes. It works on pin 2 and pin 3.',
      form: 'attachInterrupt(digitalPinToInterrupt(pin), function, FALLING);',
      code: 'volatile int count = 0;\n\nvoid onPress() {\n  count++;\n}\n\nvoid setup() {\n  pinMode(2, INPUT_PULLUP);\n  attachInterrupt(digitalPinToInterrupt(2), onPress, FALLING);\n}\n\nvoid loop() {\n}',
      at: 'all',
      lesson: 'L20'
    }
  ]);

  group('mistakes', 'It does not work', 'The mistakes that everybody makes', [
    {
      id: 'no semicolon',
      title: 'The ; is missing',
      say: 'Look at the end of the line above the red mark. Add a semicolon there.',
      bad: 'digitalWrite(13, HIGH)\ndelay(500);',
      code: 'digitalWrite(13, HIGH);\ndelay(500);',
      at: 'loop',
      lesson: 'L01'
    },
    {
      id: 'no brace',
      title: 'A } is missing',
      say: 'Count the braces. Each { needs its own }.',
      bad: 'if (digitalRead(2) == LOW) {\n  digitalWrite(13, HIGH);',
      code: 'if (digitalRead(2) == LOW) {\n  digitalWrite(13, HIGH);\n}',
      at: 'loop',
      lesson: 'L05'
    },
    {
      id: 'capital letters',
      title: 'Capital letters',
      say: 'Capital and small letters are different. Write digitalWrite with a capital W.',
      bad: 'digitalwrite(13, HIGH);',
      code: 'digitalWrite(13, HIGH);',
      at: 'loop',
      lesson: 'L01'
    },
    {
      id: 'one equals sign',
      title: '= and ==',
      say: 'One = puts a value in a box. Two == compare two values. A question needs two.',
      pre: 'int state = 0;',
      bad: 'if (state = 1) {\n  digitalWrite(13, HIGH);\n}',
      code: 'if (state == 1) {\n  digitalWrite(13, HIGH);\n}',
      at: 'loop',
      runs: true,
      lesson: 'L05'
    },
    {
      id: 'unknown name',
      title: 'The name is not known',
      say: 'Make the variable before you use it. Check that you write its name the same way each time.',
      bad: 'counter = counter + 1;',
      code: 'int counter = 0;\ncounter = counter + 1;',
      at: 'loop',
      lesson: 'L04'
    }
  ]);

  // ---------- Find an entry ----------
  const all = G.flatMap(g => g.items.map(e => Object.assign(e, { group: g.id, title: e.title || e.id })));
  const by = new Map();
  for (const e of all) for (const n of [e.id, ...(e.names || [])]) if (!by.has(n)) by.set(n, e);

  // Each other function that the simulator knows gets a short entry from the compiler table.
  const B = AS.cpp.builtins,
    more = [];
  const add = (name, form, say, from = '') => {
    if (!say || (!from && by.has(name))) return;
    more.push({ id: from + name, title: from + name, form, say, group: 'more' });
  };
  for (const [n, f] of Object.entries(B.fns)) add(n, f.sig, f.doc);
  for (const [n, f] of Object.entries(B.str)) add(n, f.sig, f.doc, 'text.');
  for (const [k, l] of Object.entries(B.libs))
    for (const [n, f] of Object.entries(l.m))
      if (!by.has(`${k === 'HardwareSerial' ? 'Serial' : k}.${n}`))
        add(n, f.sig, f.doc, (k === 'HardwareSerial' ? 'Serial' : k.replace(/Class$/, '')) + '.');
  for (const e of more) if (!by.has(e.id)) by.set(e.id, e);

  // The same text with no comments and no quotes. The length stays the same.
  const bare = s =>
    s.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g, m => m.replace(/[^\n]/g, ' '));
  const depth = s => [...bare(s)].reduce((d, c) => d + (c === '{' ? 1 : c === '}' ? -1 : 0), 0);
  // The place of a function: the start of its line, its { and its }.
  function body(code, name) {
    const s = bare(code),
      m = new RegExp(`^[ \\t]*void\\s+${name}\\s*\\([^)]*\\)\\s*\\{`, 'm').exec(s);
    if (!m) return null;
    const open = m.index + m[0].length - 1;
    let d = 0;
    for (let i = open; i < s.length; i++) {
      if (s[i] === '{') d++;
      else if (s[i] === '}' && !--d) return { start: m.index, open, end: i };
    }
    return null;
  }
  const low = s => s.toLowerCase();
  // 0 = no match. A larger number is a better match.
  function score(e, q) {
    const names = [e.id, e.title, ...(e.names || [])].map(low);
    if (names.includes(q)) return 100;
    if (names.some(n => n.startsWith(q) || n.split('.').pop().startsWith(q))) return 60;
    if (names.some(n => n.includes(q))) return 40;
    const text = low(e.say + ' ' + (e.form || ''));
    if ((e.tags || []).some(t => low(t) === q || low(t).startsWith(q))) return 50;
    const words = q.split(/\s+/).filter(Boolean);
    return words.length && words.every(w => text.includes(w) || names.some(n => n.includes(w))) ? 20 : 0;
  }
  return {
    groups: G,
    all,
    more,
    /** The entry for a word in the code, for example "digitalWrite" or "Serial.println". */
    of(word, owner) {
      return (owner && by.get(owner + '.' + word)) || by.get(word) || null;
    },
    /** The entries for a search text, the best match first. */
    find(text) {
      const q = low(text.trim());
      if (!q) return [];
      return all
        .concat(more)
        .map((e, i) => ({ e, i, s: score(e, q) - (e.group === 'more' ? 5 : 0) }))
        .filter(x => x.s > 0)
        .sort((a, b) => b.s - a.s || a.i - b.i)
        .slice(0, 40)
        .map(x => x.e);
    },
    /**
     * Puts an example into a sketch. caret: the place of the cursor, if there was one.
     * Returns { code, line, lines, places }, or null if the sketch has no setup() and loop().
     */
    insert(code, e, caret) {
      const setup = body(code, 'setup'),
        loop = body(code, 'loop');
      if (!setup || !loop) return null;
      const add = [],
        text = e.code.replace(/\s+$/, ''),
        pad = t => t.replace(/^(?=.)/gm, '  ') + '\n';
      if (e.at === 'top') {
        // A second copy of a variable or a function is an error. Show the copy that is there.
        const there = code.indexOf(text);
        if (there >= 0)
          return { code, line: code.slice(0, there).split('\n').length, lines: text.split('\n').length, places: 0 };
        add.push([setup.start, text + '\n\n', true]);
      } else {
        const b = e.at === 'setup' ? setup : loop;
        let at = b.end;
        if (caret > b.open && caret <= b.end) {
          // Below the line of the cursor, but only at the first level of the block.
          const eol = code.indexOf('\n', caret);
          if (eol >= 0 && eol < b.end && depth(code.slice(b.open, eol)) === 1) at = eol + 1;
        }
        // The closing } is at the start of its line. A block on one line gets a new line first.
        const own = at === b.end && !/(^|\n)[ \t]*$/.test(code.slice(0, at));
        if (at === b.end && !own) at = code.lastIndexOf('\n', at - 1) + 1;
        add.push([at, (own ? '\n' : '') + pad(text), true]);
      }
      const has = l => code.includes(l.trim()),
        pre = (e.pre || '').split('\n').filter(l => l.trim() && !has(l)),
        inc = pre.filter(l => /^\s*#include/.test(l)),
        vars = pre.filter(l => !/^\s*#include/.test(l));
      if (vars.length) add.push([setup.start, vars.join('\n') + '\n\n']);
      if (inc.length) add.push([0, inc.join('\n') + '\n' + (/^\s*#include/.test(code) ? '' : '\n')]);
      let out = code,
        line = 0;
      // The last place first, so that the other places stay correct.
      add.sort((a, b) => b[0] - a[0] || (a[2] ? -1 : 1));
      for (const [at, t, main] of add) {
        out = out.slice(0, at) + t + out.slice(at);
        if (main) line = out.slice(0, at).split('\n').length + (t[0] === '\n' ? 1 : 0);
        else line += t.split('\n').length - 1;
      }
      return { code: out, line, lines: text.split('\n').length, places: add.length };
    },
    /** A complete sketch for an example. The tests compile and run each one. */
    sketch(e, code = e.code) {
      if (e.at === 'all') return code;
      const pins =
          '  Serial.begin(9600);\n  pinMode(2, INPUT_PULLUP);\n  pinMode(8, OUTPUT);\n  pinMode(13, OUTPUT);\n',
        put = (at, t) => (e.at === at ? t.replace(/^/gm, '  ') + '\n' : '');
      return `${e.pre ? e.pre + '\n\n' : ''}${e.at === 'top' ? code + '\n\n' : ''}void setup() {\n${pins}${put('setup', code)}}\n\nvoid loop() {\n${put('loop', code)}}\n`;
    }
  };
})();
