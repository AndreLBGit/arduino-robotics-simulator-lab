// Blocks: a view of the sketch. The text of the sketch is the only truth, and each block edit is a text edit.
import AS from '../../as.js';
import { calls, catalogue } from './catalogue.js';
import { copy, insert, move, places, remove, set } from './edit.js';
import { GROUPS } from './forms.js';
import { read } from './read.js';

AS.blocks = { read, groups: GROUPS, catalogue, calls, places, insert, remove, move, copy, set };
