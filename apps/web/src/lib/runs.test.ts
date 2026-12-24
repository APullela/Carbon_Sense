import { expect, test } from 'vitest';
import { gateStopped } from './runs';
const steps = (...list: [string, string][]) => list.map(([name, conclusion]) => ({ name, conclusion }));
test('a job counts as stopped when everything after the gate was skipped', () => {
  // As GitHub answered for one of our own runs.
  expect(
    gateStopped(
      steps(
        ['Set up job', 'success'],
        ['Run actions/checkout@v6', 'success'],
        ['Run ./gate', 'success'],
        ['Run npm ci', 'skipped'],
        ['Run npm run unit', 'skipped'],
        ['Post Run actions/checkout@v6', 'success'],
        ['Complete job', 'success'],
      ),
    ),
  ).toBe(true);
});
test('a step that only runs when something fails doesn’t make it stopped', () => {
  expect(
    gateStopped(
      steps(
        ['Run actions/checkout@v6', 'success'],
        ['Run APullela/Carbon_Sense/gate@main', 'success'],
        ['Run npm test', 'success'],
        ['Upload pictures of the failure', 'skipped'],
        ['Complete job', 'success'],
      ),
    ),
  ).toBe(false);
});
test('no gate, nothing after it, or no answer: not stopped', () => {
  expect(gateStopped(steps(['Run npm test', 'success'], ['Tell everybody', 'skipped']))).toBe(false);
  expect(gateStopped(steps(['Run ./gate', 'success'], ['Complete job', 'success']))).toBe(false);
  expect(gateStopped(undefined)).toBe(false);
});
