// The robot challenges: a goal, a score and three stars.
import AS from '../../as.js';

AS.challenges = [];
(function () {
  const { car, DRIVE, DRIVEF, MODES, PING, follow } = AS.robotKit,
    CONTACT = 5, // seconds for each contact
    SONAR = 'const int TRIG = 12;\nconst int ECHO = 11;\n',
    SETUP = MODES + '  pinMode(TRIG, OUTPUT);\n  pinMode(ECHO, INPUT);\n',
    add = c => AS.listPut(AS.challenges, c),
    inside = (g, s) => s.x > g.x && s.x < g.x + g.w && s.y > g.y && s.y < g.y + g.h,
    contacts = s => (s.bumps ? ` Contacts: ${s.bumps}.` : ''),
    lapText = s =>
      `Lap: ${Math.min(100, Math.round((Math.abs(s.prog) / (2 * Math.PI)) * 100))} %. Off the line: ${(s.off / 1000).toFixed(1)} s.`;

  // judge(state of the robot, seconds, memory) gives { score }, { lost: reason } or { info: text }.
  const lap = (s, t) =>
    s.off > 3000
      ? { lost: 'The robot was off the line for more than 3 seconds.' }
      : s.lap >= 1
        ? { score: t }
        : { info: lapText(s) };

  add({
    id: 'c-park',
    title: 'Park the robot',
    about: 'Drive to the parking place and stop between the two boxes.',
    map: 'park',
    goal: ['Drive into the green parking place. Then stop there for one second.'],
    rules: ['Each contact adds 5 seconds.', 'You have 30 seconds.'],
    first: 'The robot must stop at the correct time. Write your code at the marked line. Then click Run.',
    tip: 'The two motors are not equal, so the robot does not drive straight. Give the right motor a little more speed.',
    unit: 's',
    stars: [9, 4.5],
    limit: 30,
    judge(s, t, m) {
      const still = Math.abs(s.vl) + Math.abs(s.vr) < 0.01 && inside(AS.world.MAPS.park.goal, s);
      if (!still) m.from = null;
      else if (m.from == null) m.from = t;
      if (still && t - m.from >= 1) return { score: m.from + s.bumps * CONTACT };
      return { info: (still ? 'Wait in the parking place.' : `Path: ${s.path.toFixed(1)} m.`) + contacts(s) };
    },
    start: () =>
      car(
        'park',
        DRIVE +
          SONAR +
          '\nvoid setup() {\n  Serial.begin(9600);\n' +
          SETUP +
          '}\n\nvoid loop() {\n  long distance = readDistance();\n  Serial.println(distance);\n\n  drive(120, 120);\n  // Stop when the robot is in the parking place.\n\n  delay(20);\n}\n\n' +
          PING +
          DRIVEF
      ),
    solution: () =>
      car(
        'park',
        DRIVE +
          SONAR +
          '\nvoid setup() {\n' +
          SETUP +
          '}\n\nvoid loop() {\n  long distance = readDistance();\n\n  if (distance > 25) {\n    drive(170, 174);   // The right motor needs a little more speed.\n  } else {\n    drive(0, 0);\n  }\n  delay(20);\n}\n\n' +
          PING +
          DRIVEF
      )
  });

  add({
    id: 'c-race',
    title: 'Line race',
    about: 'Drive one lap on the line as fast as you can.',
    map: 'line',
    goal: ['Follow the black line for one full lap.'],
    rules: ['The robot must not be off the line for more than 3 seconds in total.', 'You have 60 seconds.'],
    first: 'Use the three line sensors, as in lesson 26. Then click Run.',
    tip: 'Drive fast on the straight parts. Drive slowly only when a side sensor sees the line.',
    unit: 's',
    stars: [20, 11],
    limit: 60,
    judge: lap,
    start: () => AS.lessons.find(l => l.id === 'L26').start(),
    solution: () => car('line', follow(false), true)
  });

  add({
    id: 'c-track',
    title: 'Race track',
    about: 'The track has curves to the left and to the right. Find the best speed.',
    map: 'track',
    goal: ['Follow the track for one full lap.'],
    rules: ['The robot must not be off the line for more than 3 seconds in total.', 'You have 90 seconds.'],
    first: 'Use the three line sensors, as in lesson 26. Then click Run.',
    tip: 'Use the error to set the turn speed. A small error needs a small turn.',
    unit: 's',
    stars: [19, 11],
    limit: 90,
    judge: lap,
    start: () => {
      const p = AS.lessons.find(l => l.id === 'L26').start();
      p.parts.find(q => q.kind === 'robot').props.map = 'track';
      return p;
    },
    solution: () => car('track', follow(false), true)
  });

  add({
    id: 'c-maze',
    title: 'Maze',
    about: 'Find the way out with one distance sensor.',
    map: 'maze',
    goal: ['Drive through the maze to the green area.'],
    rules: ['Each contact adds 5 seconds.', 'You have 90 seconds.'],
    first: 'The robot drives against the wall. Write your code at the marked line. Then click Run.',
    tip: 'Stop in front of a wall. Look to the right. If that way is not free, look to the other side.',
    unit: 's',
    stars: [26, 18],
    limit: 90,
    judge: (s, t) =>
      inside(AS.world.MAPS.maze.goal, s)
        ? { score: t + s.bumps * CONTACT }
        : { info: `Path: ${s.path.toFixed(1)} m.` + contacts(s) },
    start: () =>
      car(
        'maze',
        DRIVE +
          SONAR +
          '\nvoid setup() {\n  Serial.begin(9600);\n' +
          SETUP +
          '}\n\nvoid loop() {\n  long distance = readDistance();\n  Serial.println(distance);\n\n  drive(150, 154);\n  // If there is a wall in front: stop, look to the two sides and turn.\n\n  delay(20);\n}\n\n' +
          PING +
          DRIVEF
      ),
    solution: () =>
      car(
        'maze',
        DRIVE +
          SONAR +
          'const int QUARTER = 440;   // time in ms for a turn of 90 degrees\n\nvoid setup() {\n' +
          SETUP +
          '}\n\nvoid loop() {\n  if (readDistance() > 22) {\n    drive(150, 154);\n  } else {\n    halt();\n    turnRight(QUARTER);\n    if (readDistance() < 45) {   // The right side is not free.\n      turnRight(2 * QUARTER);     // Now the robot looks to the left side.\n    }\n  }\n  delay(20);\n}\n\nvoid turnRight(int time) {\n  drive(150, -154);\n  delay(time);\n  halt();\n}\n\nvoid halt() {\n  drive(0, 0);\n  delay(300);\n}\n\n' +
          PING +
          DRIVEF
      )
  });

  add({
    id: 'c-clean',
    title: 'Clean the room',
    about: 'Your robot is a vacuum cleaner. Clean as much of the floor as you can in 60 seconds.',
    map: 'dirt',
    goal: ['Drive over as much of the floor as you can. The run stops after 60 seconds.'],
    rules: ['A contact is not a problem.', 'You need 35 % for the first star.'],
    first: 'The robot stops at the first wall. Write your code at the marked line. Then click Run.',
    tip: 'Many robot cleaners drive to a wall, turn by a different angle each time and drive again.',
    unit: '%',
    stars: [45, 70],
    limit: 60,
    judge(s, t) {
      const n = s.clean.length,
        p = (100 * n) / (n + s.dirt.length);
      if (t < 60) return { info: `Clean: ${Math.floor(p)} %.` };
      return p >= 35 ? { score: p } : { lost: `Clean: ${Math.floor(p)} %. You need 35 %.` };
    },
    start: () =>
      car(
        'dirt',
        DRIVE +
          SONAR +
          '\nvoid setup() {\n  Serial.begin(9600);\n' +
          SETUP +
          '}\n\nvoid loop() {\n  long distance = readDistance();\n\n  drive(200, 206);\n  // At a wall: go back a little, turn and drive again.\n\n  delay(20);\n}\n\n' +
          PING +
          DRIVEF
      ),
    solution: () =>
      car(
        'dirt',
        DRIVE +
          SONAR +
          '\nvoid setup() {\n' +
          SETUP +
          '  randomSeed(7);\n}\n\nvoid loop() {\n  if (readDistance() > 8) {\n    drive(250, 255);\n  } else {\n    drive(-150, -154);\n    delay(250);\n    drive(150, -154);\n    delay(random(350, 800));   // a different angle each time\n  }\n  delay(20);\n}\n\n' +
          PING +
          DRIVEF
      )
  });

  // Follows one run after the other. The screen and the tests both use this class.
  AS.ChallengeRun = class {
    constructor(challenge, sim) {
      this.c = challenge;
      this.sim = sim;
      this.reset();
    }
    reset() {
      this.st = null; // the state of the robot in this run
      this.memory = {};
      this.end = null; // { score, stars } or { lost }
      this.info = '';
    }
    // Call this often during a run. It gives the result one time, at the end.
    poll() {
      const c = this.c,
        sim = this.sim;
      if (sim.state !== 'running' && sim.state !== 'paused') return null;
      const bot = sim.project.parts.find(p => p.kind === 'robot'),
        P = bot && sim.part(bot.id);
      if (!P) return this.stop({ lost: 'The circuit has no robot car.' });
      if (this.st !== P.st) {
        this.reset();
        this.st = P.st;
      }
      if (this.end) return null;
      if (P.st.map !== c.map)
        return this.stop({ lost: `Select the area "${AS.world.MAPS[c.map].name}" in the settings of the robot.` });
      const t = sim.ms / 1000,
        r = c.judge(P.st, t, this.memory);
      this.info = r.info || '';
      if (r.score !== undefined) return this.stop({ score: r.score, stars: this.stars(r.score) });
      if (r.lost) return this.stop({ lost: r.lost });
      return t > c.limit ? this.stop({ lost: `The time is over. The limit is ${c.limit} seconds.` }) : null;
    }
    stop(end) {
      this.st = this.st || {};
      this.end = end;
      return end;
    }
    stars(score) {
      return 1 + this.c.stars.filter(v => !this.worse(score, v)).length;
    }
    worse(a, b) {
      return this.c.unit === '%' ? a < b : a > b;
    }
  };
  AS.scoreText = (c, score) => (c.unit === '%' ? `${Math.floor(score)} %` : `${score.toFixed(1)} s`);
})();
