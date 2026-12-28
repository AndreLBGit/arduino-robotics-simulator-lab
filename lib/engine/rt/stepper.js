// The library Stepper. It uses the same steps as version 1.1.3.
import AS from '../../as.js';

const PHASE = {
  2: ['01', '11', '10', '00'],
  4: ['1010', '0110', '0101', '1001']
};

AS.addStepper = function (R, io, problem) {
  R.lib.Stepper = class Stepper {
    constructor(n, ...pins) {
      this.n = n;
      this.pins = pins.filter(p => p >= 0);
      this.pos = 0;
      this.last = 0;
      this.stepTime = 0;
    }
    ready() {
      if (!this.on) for (const p of this.pins) R.f.pinMode(p, 1);
      this.on = true;
    }
    setSpeed(rpm) {
      this.ready();
      if (rpm <= 0) problem('P_STEP_SPEED', { rpm });
      // As in the real library, 0 or a negative number gives a wait of more than one hour.
      this.stepTime = rpm ? Math.trunc(Math.trunc(6e7 / this.n) / rpm) >>> 0 : 0xffffffff;
    }
    *step(steps) {
      this.ready();
      const table = PHASE[this.pins.length === 2 ? 2 : 4],
        d = Math.sign(steps);
      for (let left = Math.abs(steps); left > 0; left--) {
        yield* R.until(Math.max(R.us + 20, this.last + this.stepTime));
        this.last = R.us;
        this.pos = (this.pos + d + this.n) % this.n;
        const bits = table[this.pos % 4];
        this.pins.forEach((p, i) => R.f.digitalWrite(p, +bits[i]));
      }
    }
    version() {
      return 5;
    }
  };
};
