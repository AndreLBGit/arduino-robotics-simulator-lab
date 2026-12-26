// The lists of lessons and examples for the pages that the server renders.
import AS from './engine/index.js';

export type Lesson = {
  id: string;
  n: number;
  level: number;
  title: string;
  minutes: number;
  learn: string[];
  steps: string[];
};
export type Example = { id: string; title: string; about: string };
type Raw = { id: string; level: number; title: string; minutes: number; learn: string[]; steps: { id: string }[] };

export const LEVELS: Record<number, string> = {
  1: 'Start',
  2: 'Signals',
  3: 'Motion and display',
  4: 'Intermediate code',
  5: 'Robots'
};
export const lessons: Lesson[] = AS.lessons.map((l: Raw, i: number) => ({
  id: l.id,
  n: i + 1,
  level: l.level,
  title: l.title,
  minutes: l.minutes,
  learn: l.learn,
  steps: l.steps.map(s => s.id)
}));
export const examples: Example[] = AS.examples.map((x: Example) => ({ id: x.id, title: x.title, about: x.about }));
