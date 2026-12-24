import study from '@data/repeats.json';
/** One repeat in how many checks, at the projects we counted. Always worked out from the saved count. */
export const ONE_IN = Math.round(study.checks / study.repeats);
/** The project with the most repeats, and what the count would be without it. One busy project can bend an average. */
export const LOUDEST = [...study.list].sort((a, b) => b.repeats - a.repeats)[0]!;
export const ONE_IN_WITHOUT = Math.round((study.checks - LOUDEST.checks) / (study.repeats - LOUDEST.repeats));
