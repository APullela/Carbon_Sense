export type StopId = 'start' | 'now' | 'wasted' | 'clean' | 'home' | 'proof' | 'made' | 'give';
/**
 * The road has only three colors: electric blue, paper, and an acid yellow that is a little too much. In the code the yellow is still called
 * ember. It always marks the same thing: work that is done again, or something you can press. See DECISIONS.md.
 */
export type Ground = 'blue' | 'paper' | 'ember';
export const GROUND: Record<Ground, { road: string; word: string; side: string }> = {
  blue: { road: '#0A3CFF', word: '#EEFF00', side: '#070B2B' },
  paper: { road: '#DCEBFF', word: '#070B2B', side: '#2D68FF' },
  ember: { road: '#FFF800', word: '#070B2B', side: '#FFFFFF' },
};
export const STOPS: { id: StopId; name: string; word: string; ground: Ground }[] = [
  { id: 'start', name: 'Start', word: 'Stop doing it twice', ground: 'blue' },
  { id: 'now', name: 'The problem', word: 'The problem', ground: 'paper' },
  { id: 'wasted', name: 'Repeats', word: 'Repeats', ground: 'ember' },
  { id: 'clean', name: 'Clean hours', word: 'Clean hours', ground: 'blue' },
  { id: 'home', name: 'At home', word: 'At home', ground: 'paper' },
  { id: 'proof', name: 'Proved', word: 'Proved', ground: 'blue' },
  { id: 'made', name: 'How it works', word: 'How it works', ground: 'paper' },
  { id: 'give', name: 'Give back', word: 'Give back', ground: 'blue' },
];
export const GIVE = [
  {
    name: 'Green Software Foundation',
    short: ['Green', 'Software'],
    does: 'Help write the standards for green software.',
    week: 'Read one open discussion and add what your club has seen.',
    url: 'https://greensoftware.foundation',
  },
  {
    name: 'Carbon Aware SDK',
    short: ['Carbon', 'Aware SDK'],
    does: 'Build tools that run code when power is cleanest.',
    week: 'Run the sample and report one step that confused you.',
    url: 'https://github.com/Green-Software-Foundation/carbon-aware-sdk',
  },
  {
    name: 'CodeCarbon',
    short: ['Code', 'Carbon'],
    does: 'Improve the tool that measures code’s CO₂.',
    week: 'Measure one of your own scripts with it.',
    url: 'https://github.com/mlco2/codecarbon',
  },
  {
    name: 'Electricity Maps',
    short: ['Electricity', 'Maps'],
    does: 'Write parsers for grid data.',
    week: 'Open the list of parsers and find one that needs a fix.',
    url: 'https://github.com/electricitymaps/electricitymaps-contrib',
  },
  {
    name: 'ClimateTriage',
    short: ['Climate', 'Triage'],
    does: 'Find starter issues in open-source climate code.',
    week: 'Pick one issue in a language you know.',
    url: 'https://climatetriage.com',
  },
  {
    name: 'Green Web Foundation',
    short: ['Green', 'Web'],
    does: 'Help estimate the carbon cost of websites.',
    week: 'Check your school club’s site with CO2.js.',
    url: 'https://github.com/thegreenwebfoundation/co2.js',
  },
  {
    name: 'Climate Change AI',
    short: ['Climate', 'Change AI'],
    does: 'Get matched to climate projects.',
    week: 'Read one project summary and write down a question.',
    url: 'https://www.climatechange.ai',
  },
  {
    name: 'ClimateAction.tech',
    short: ['Climate', 'Action'],
    does: 'Join tech workers cutting emissions at work.',
    week: 'Read their guide and try one step.',
    url: 'https://climateaction.tech',
  },
];
