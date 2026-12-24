import study from '@data/repeats.json';
/** One repeat in how many checks, at the projects we counted. Always worked out from the saved count. */
export const ONE_IN = Math.round(study.checks / study.repeats);
