// Helpers that the tests of many parts use.
export const lines = sim => sim.serial.split('\r\n').slice(0, -1);
export const lastLine = sim => lines(sim).at(-1);
export const codes = sim => sim.problems().map(p => p.code);
export const faults = sim =>
  sim
    .problems()
    .filter(p => p.severity !== 'info')
    .map(p => p.message);
export const blames = (sim, id) => sim.problems().some(p => p.refs.some(r => r.part === id));
