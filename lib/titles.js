// The search title of each public page: the words that a student types. A title has 60 characters at most.
const LESSONS = [
  'Arduino blink LED: first sketch',
  'LED and resistor on a breadboard',
  'Arduino traffic light with 3 LEDs',
  'Arduino Serial Monitor and variables',
  'Arduino push button with INPUT_PULLUP',
  'Arduino potentiometer and analogRead',
  'Fade an LED with PWM and analogWrite',
  'LED brightness with a potentiometer',
  'Arduino night light with an LDR',
  'Arduino thermometer with a TMP36',
  'Arduino RGB LED color mixer',
  'Play a melody with a buzzer and tone()',
  'Arduino servo motor control',
  'DC motor with a transistor',
  'Arduino ultrasonic distance sensor',
  'Arduino I2C LCD display',
  'Arduino millis() without delay()',
  'Count button presses with debounce',
  'Arduino state machine with switch',
  'Arduino interrupts: attachInterrupt()',
  'Arduino 74HC595 shift register',
  'Arduino 7-segment display counter',
  'Write a C++ class for Arduino',
  'Arduino robot car with two motors',
  'Arduino obstacle avoiding robot',
  'Arduino line follower robot'
];
const BUILDS = {
  reaction: 'Reaction game for two players',
  mood: 'Mood lamp with an RGB LED',
  memory: 'Memory game with LEDs and buttons',
  plant: 'Plant monitor with a soil moisture sensor',
  parking: 'Parking sensor with NeoPixels',
  safe: 'Safe with a secret code and a servo',
  clock: 'Alarm clock with an LCD',
  fan: 'Temperature controlled fan',
  radar: 'Ultrasonic radar with a servo',
  racer: 'Line follower robot with PD control',
  maze: 'Maze solving robot',
  lift: 'Lift with three floors',
  logger: 'Data logger with serial commands',
  square: 'Robot car with wheel encoders',
  arm: 'Robot arm that repeats movements',
  store: 'Warehouse robot'
};
const EXAMPLES = {
  rainbow: 'NeoPixel rainbow',
  alarm: 'PIR motion sensor alarm',
  weather: 'Weather station with DHT11 and LCD',
  reaction: 'Reaction timer with a button',
  charge: 'Capacitor charge curve',
  scanner: 'I2C scanner: find an address',
  hbridge: 'L293D motor driver, two directions',
  remote: 'Robot car with serial control',
  'parking-sensor': 'HC-SR04 parking sensor with a buzzer',
  joystick: 'Joystick controls a servo motor',
  'relay-fan': 'Relay module switches a fan',
  keypad: 'Keypad door lock with a servo',
  stepper: 'Stepper motor 28BYJ-48 with a knob',
  clock: 'DS3231 clock with an alarm',
  oled: 'OLED display SSD1306 graph',
  'ir-remote': 'IR remote control for a servo'
};

const searchTitle = {
  lesson: id => `${LESSONS[id - 1]} | Arduino lesson ${id}`,
  build: id => `${BUILDS[id]} | Arduino project`,
  example: id => `${EXAMPLES[id]} | Arduino example`,
  challenge: (id, name) => `Robot challenge: ${name} | Arduino simulator`
};

/** The title of a public page. Other pages have none. */
export function titleOf(path, name) {
  const [, kind, id] = path.split('/');
  return searchTitle[kind]?.(id, name);
}
