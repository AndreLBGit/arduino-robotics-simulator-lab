// The stop lines after a block edit.
import '../lib/ui/stops.js';

export default ({ AS, test, eq }) => {
  const code = 'void loop() {\n  a();\n  b();\n  a();\n  c();\n}\n',
    line = n =>
      code
        .split('\n')
        .slice(0, n - 1)
        .join('\n').length + (n > 1 ? 1 : 0),
    stops = (list, from, to, text) => AS.moveStops(code, new Set(list), from, to, text);

  test('stops: a new line moves the stops below it', () => {
    eq(stops([2, 3, 5], line(3), line(3), '  x();\n'), [2, 4, 6]);
    eq(stops([2, 3, 5], line(3) - 1, line(3) - 1, '\n  x();'), [2, 4, 6]);
  });
  test('stops: a changed number keeps the stop of its line', () => {
    eq(stops([3, 4], line(3) + 2, line(3) + 3, 'long'), [3, 4]);
  });
  test('stops: a removed line loses its stop', () => {
    eq(stops([2, 3, 5], line(3), line(4), ''), [2, 4]);
    eq(stops([4], line(4), line(5), ''), [], 'an equal line above does not get the stop');
    eq(stops([4], line(4) - 1, line(5) - 1, ''), []);
  });
  test('stops: a line that moves keeps its stop', () => {
    eq(stops([3], line(3), line(6), '  a();\n  c();\n  b();\n'), [5]);
    eq(stops([5], line(2), line(6), '  c();\n  a();\n  b();\n  a();\n'), [2]);
  });
};
