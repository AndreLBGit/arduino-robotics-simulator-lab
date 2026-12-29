// The stop lines of the sketch after a change of the text.
import AS from '../as.js';

/** The stop lines after a replacement. A line that moves inside the replaced text keeps its stop. */
AS.moveStops = (code, stops, from, to, text) => {
  if (!stops.size) return [];
  const old = code.split('\n'),
    now = (code.slice(0, from) + text + code.slice(to)).split('\n'),
    // The index of the first line that is fully inside the replacement.
    first = code.slice(0, from).split('\n').length - (from && code[from - 1] !== '\n' ? 0 : 1),
    shift = now.length - old.length,
    starts = [];
  let at = 0;
  for (const l of old) {
    starts.push(at);
    at += l.length + 1;
  }
  const end = now.length - old.filter((_, i) => starts[i] >= to).length;
  return [...stops].flatMap(line => {
    const start = starts[line - 1];
    if (start >= to) return line + shift;
    if (start < from) return line;
    const same = (l, i) => l.trim() === old[line - 1].trim() && i >= first,
      nth = old.slice(0, line - 1).filter(same).length,
      places = now.slice(0, end).flatMap((l, i) => (same(l, i) ? i + 1 : []));
    return places[nth] ?? (shift ? [] : line);
  });
};
