// All sketches of the app, without doubles, for the tests of the blocks.
export function sketches(AS) {
  const all = [],
    seen = new Set();
  const add = (group, name, project) => {
    if (typeof project?.code !== 'string' || seen.has(group + project.code)) return;
    seen.add(group + project.code);
    all.push({ group, name, code: project.code });
  };
  for (const [group, items] of [
    ['lessons', AS.lessons],
    ['projects', AS.projects],
    ['challenges', AS.challenges]
  ])
    for (const x of items) {
      add(group, x.id + ' start', x.start?.());
      add(group, x.id + ' solution', x.solution?.());
      for (const s of x.steps ?? []) add(group, `${x.id} ${s.id}`, s.sol?.());
      add(group, x.id + ' challenge', x.challenge?.sol?.());
    }
  for (const x of AS.examples) add('examples', x.id, x.make());
  return all;
}

export const walk = (blocks, visit) => {
  for (const block of blocks) {
    visit(block);
    for (const slot of block.slots) if (slot.block) walk([slot.block], visit);
    for (const body of block.bodies) walk(body.blocks, visit);
  }
};

/** Finds a letter that has no block or two blocks. Gives '' when all letters are correct. */
export function lost(code, tops) {
  const isEmpty = text => !/[^ \t\r\n\u00a0]/.test(text);
  let bad = '';
  const list = (blocks, from, to, where) => {
    let at = from;
    for (const b of blocks) {
      if (b.from < at || b.to > to || b.to <= b.from) bad ||= `${where}: ${b.key} is outside its place`;
      if (!isEmpty(code.slice(at, b.from))) bad ||= `${where}: "${code.slice(at, b.from).trim()}" has no block`;
      inside(b);
      at = b.to;
    }
    if (!isEmpty(code.slice(at, to))) bad ||= `${where}: "${code.slice(at, to).trim()}" has no block`;
  };
  const inside = b => {
    const parts = [...b.slots, ...b.bodies, ...(b.note ? [b.note] : [])].sort((x, y) => x.from - y.from || x.to - y.to);
    let at = b.from;
    for (const p of parts) {
      if (p.from < at || p.to < p.from || p.to > b.to) bad ||= `${b.key}: ${p.key} is outside its block`;
      at = p.to;
      if (p.blocks) list(p.blocks, p.from, p.to, p.key);
      if (p.block) {
        if (p.block.from !== p.from || p.block.to !== p.to) bad ||= `${p.key}: the value is not equal to its slot`;
        inside(p.block);
      }
    }
  };
  list(tops, 0, code.length, 'top');
  return bad;
}

/** Small sketches with the text that is difficult for an edit. */
const DIFFICULT = {
  'comment after {':
    'void setup() { // one time\n}\nvoid loop() { // blink\n  digitalWrite(13, HIGH); delay(500);\n  digitalWrite(13, LOW); delay(501); }\n',
  'one line in a body': 'void setup() { // on\n  delay(1); }\nvoid loop() { delay(2); delay(3); }\n',
  'two on one line':
    'void setup() {}\nvoid loop() {\n  delay(1); delay(2); // two\n  delay(3);  delay(4); /* four */ delay(5);\n}\n',
  'comments that end with */':
    '#define LED 13 /* red */\n#define FAST 5 // ms */\nvoid setup() {\n  // digitalWrite(LED, HIGH); /* on */\n  delay(FAST); delay(6);\n}\nvoid loop() {\n  delay(1); // wait */\n  delay(LED); // */\n}\n',
  'macro with a local name':
    '#define SHOW Serial.println(n)\n#define NEXT n++\nvoid setup() {\n  Serial.begin(9600);\n}\nvoid loop() {\n  int n = 0;\n  SHOW;\n  for (int i = 0; i < 3; i++) {\n    NEXT;\n  }\n  SHOW; delay(5);\n}\n',
  counters:
    'volatile int turns = 0;\nstatic const byte STEPS = 4;\nvoid setup() {\n  for (byte i = 0; i < 200; i++) {\n    turns = turns + 1;\n  }\n  for (byte i = 0; i < STEPS; i++) turns += i;\n}\nvoid loop() {\n  static unsigned long last = 0;\n  for (int i = 9; i >= 0; i -= 3) {\n    for (int j = 0; j < 2; j++) {\n      delay(i * j);\n    }\n  }\n  last++;\n}\n',
  'no braces':
    'int a = 1;\nvoid setup() {}\nvoid loop() {\n  if (a > 1) delay(1);   // small\n  else if (a < -1) delay(2);\n  // the rest\n  else\n    delay(3);\n  while (a > 5) a--;\n  for (int i = 0; i < 3; i++) if (a == i) delay(i); else delay(4);\n}\n',
  'comments in the frame':
    'void setup() /* start */ {\n  if (true) /* yes */ { // 1\n    delay(1);\n  } // 2\n  // 3\n  else /* no */ { /* 4 */\n    delay(2);\n    /* 5\n       6 */\n  }\n}\nvoid loop() {\n}\n',
  '#if in a body':
    'void setup() {\n#if 1\n  delay(1);\n#else\n  delay(2);\n#endif\n  delay(3); delay(4);\n#define X 5\n  delay(X); }\nvoid loop() { }\n',
  'tight signs':
    'int x=1,y=2;int z=3;void setup(){z=x*-1;z=x-y;z=-x+-y;z=x&&!y;if(z>-1){z++;}}\nvoid loop(){delay(x*(y+z)%7);z=x<y;}\n',
  texts:
    'String s = "a // b";\nvoid setup() {\n  Serial.begin(9600);\n  Serial.println("}{ \\" /*"); // }\n  Serial.println(s + "x"); Serial.println(\'"\');\n}\nvoid loop() {\n  s = "\\\\"; // {\n}\n',
  'names of each object':
    '#define valueOf 5\nint constructor = 1;\nint toString() {\n  return 1;\n}\nvoid hasOwnProperty(int note, int isPrototypeOf) {\n  delay(note + isPrototypeOf);\n}\nvoid setup() {}\nvoid loop() {\n  hasOwnProperty(5, valueOf); // hello\n  constructor = toString();\n  toString();\n}\n',
  'no line end': '// top */\nint n = 0; int m = 1; // two\nvoid setup() { n = m; }\nvoid loop() { m++; } // end'
};
export const inLoop = text => `void setup() {\n}\n\nvoid loop() {\n${text}\n}\n`;
/** Text that is not usual, and the kinds of its blocks. */
export const UNUSUAL = {
  'an empty text': ['', ''],
  'only spaces': [' \r\n\t\n', ''],
  'two statements on one line': [inLoop('  delay(1); delay(2); // two'), 'setup loop delay delay'],
  'if without braces': [
    inLoop('  if (a) delay(1);\n  else if (b) delay(2);\n  else delay(3);'),
    'setup loop if delay delay delay'
  ],
  'a comment between if and else': [inLoop('  if (a) {\n  }\n  // other\n  else {\n  }'), 'setup loop if'],
  'an if in an if without braces': [inLoop('  if (a) if (b) delay(1); else delay(2);'), 'setup loop if if delay delay'],
  '#if around statements': [inLoop('#if FAST\n  delay(1); }\n#else\n  delay(2);\n#endif'), 'setup loop code'],
  '#if in a call': [inLoop('  delay(\n#if FAST\n  1\n#else\n  2\n#endif\n  );'), 'setup loop code'],
  'a macro with a semicolon': [
    '#define STOP delay(5); delay(6)\n' + inLoop('  STOP;\n  if (a) STOP;'),
    'code setup loop code if code'
  ],
  'a macro with the name of a block': ['#define delay(x) wait(x)\n' + inLoop('  delay(5);'), 'code setup loop code'],
  'a macro on two lines': ['#define A \\\n  5\n' + inLoop('  delay(A);'), 'code setup loop delay'],
  'a comment in a call': [inLoop('  digitalWrite(13, /* on */ HIGH);'), 'setup loop code'],
  'do and switch': [
    inLoop('  do { delay(1); } while (a);\n  switch (a) { case 1: delay(1); break; default: delay(2); }'),
    'setup loop code code'
  ],
  'a class with setup': ['class A {\n public:\n  void setup() { delay(1); }\n};\n' + inLoop(''), 'code setup loop'],
  'brackets in texts and comments': [
    inLoop('  Serial.print("}{ // \\" /*");  // } {\n  /* } */'),
    'setup loop Serial.print note'
  ],
  'a character': [inLoop("  if (c == '\\'') delay(1);"), 'setup loop if compare delay'],
  'a cast': [inLoop('  delay((int)a * 2);'), 'setup loop delay math code'],
  'a list, two names and a pointer': [
    inLoop('  int a[] = {1, 2}, b = 3;\n  int *p = a;\n  int c;'),
    'setup loop code code make'
  ],
  'a sign that C++ does not know': [inLoop('  delay(5 @ 3);'), 'setup loop code'],
  'a semicolon after a function': ['void setup() {};\nvoid loop() {}', 'setup code loop']
};
const UNUSUAL_CODE = Object.entries(UNUSUAL).map(([name, [code]]) => [name, code]);
/** Numbers that look random. The same seed gives the same numbers. */
export const dice = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const difficult = [...Object.entries(DIFFICULT), ...UNUSUAL_CODE].flatMap(([name, code]) => [
  { group: 'difficult', name, code },
  { group: 'difficult', name: name + ' (CRLF)', code: code.replace(/\n/g, '\r\n') },
  {
    group: 'difficult',
    name: name + ' (tabs)',
    code: code.replace(/^( {2})+/gm, space => '\t'.repeat(space.length / 2))
  }
]);

const PIECE =
  /^[ \t]*#(?:\\\r?\n|[^\r\n])*|\/\/[^\r\n]*|\/\*[^]*?\*\/|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\w+|\+\+|--|&&|\|\||<<|>>|->|[-+*/%&|^=!<>]=|[^\s\w]/gm;
/** The words, signs and comments of a sketch. It does not use the reader of the blocks. */
export const piecesOf = code => (code.match(PIECE) ?? []).map(p => p.replace(/\s+/g, ' ').trim());
