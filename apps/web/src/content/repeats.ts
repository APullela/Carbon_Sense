import study from '@data/repeats.json';
import small from '@data/small.json';
/** One repeat in how many checks, at the projects we counted. Always worked out from the saved count. */
export const ONE_IN = Math.round(study.checks / study.repeats);
/** The project with the most repeats, and what the count would be without it. One busy project can bend an average. */
export const LOUDEST = [...study.list].sort((a, b) => b.repeats - a.repeats)[0]!;
export const ONE_IN_WITHOUT = Math.round((study.checks - LOUDEST.checks) / (study.repeats - LOUDEST.repeats));
/** The same count in projects that hardly anybody knows. `each` has the most repeats first. */
export const SMALL = {
  projects: small.projects,
  checking: small.checking,
  checks: small.checks,
  repeats: small.repeats,
  oneIn: Math.round(small.checks / small.repeats),
  none: small.each.filter((p) => !p[1]).length,
  /** The five with the most repeats, and what the count would be without them. */
  five: small.each.slice(0, 5).reduce((n, p) => n + p[1]!, 0),
  without: Math.round(
    small.each.slice(5).reduce((n, p) => n + p[0]!, 0) / small.each.slice(5).reduce((n, p) => n + p[1]!, 0),
  ),
};
