// The race at the top of the home page: a line follower with two numbers that the visitor changes.
// tests/home.test.js runs it, so the tips below stay true.
import AS from '../engine/index.js';

export const RANGE = { speed: [120, 255], turn: [20, 180] };
export const START = { speed: 175, turn: 40 };

export function raceCode({ speed, turn }) {
  const { DRIVE, DRIVEF, MODES } = AS.robotKit;
  return `${DRIVE}const int LEFT = A0;
const int MID = A1;
const int RIGHT = A2;

int speed = ${speed};   // 120 to 255
int turn = ${turn};     // 20 to 180
int lastSide = 0;

void setup() {
${MODES}}

void loop() {
  bool left = digitalRead(LEFT);     // HIGH = black
  bool mid = digitalRead(MID);
  bool right = digitalRead(RIGHT);

  if (left && !right) lastSide = -1;
  if (right && !left) lastSide = 1;

  if (mid && !left && !right) {
    drive(speed, speed);
  } else if (lastSide < 0) {
    drive(speed - turn, speed);
  } else {
    drive(speed, speed - turn);
  }
}
${DRIVEF}`;
}
export const raceProject = v => AS.robotKit.car('track', raceCode(v), true);
export const raceChallenge = () => AS.challenges.find(c => c.id === 'c-track');

/** The advice after a run. end: { score, stars } or { lost }. */
export function tip(end, v) {
  if (end.lost)
    return v.turn < 40
      ? 'The robot cannot turn enough. Make turn larger.'
      : 'The robot is too fast for the curves. Make turn larger.';
  if (end.stars === 3) return 'You tuned a robot. Now learn how to build one.';
  return `Three stars need ${raceChallenge().stars[1].toFixed(1)} s or less. Make speed larger.`;
}
