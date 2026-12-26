// The simulation engine: compiler, circuit, parts, clock and lessons. It has no page code, so the server and the tests use it too.
// The order is important: a module can use the modules above it.
import './core.js';
import './cpp/lexer.js';
import './cpp/parser.js';
import './cpp/builtins.js';
import './cpp/compiler.js';
import './rt/runtime.js';
import './rt/libs.js';
import './rt/scheduler.js';
import './circuit/geom.js';
import './circuit/circuit.js';
import './parts/basic.js';
import './parts/modules.js';
import './parts/robot.js';
import './circuit/clip.js';
import './sim/problems.js';
import './sim/sim.js';
import './learn/builder.js';
import './learn/guide.js';
import './learn/checks.js';
import './learn/lessons-1.js';
import './learn/lessons-2.js';
import './learn/lessons-3.js';
import './learn/challenges.js';
import './learn/project.js';
import './learn/share.js';
import './learn/info.js';
export { default } from '../as.js';
