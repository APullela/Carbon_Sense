export type StopId = 'start' | 'now' | 'wasted' | 'clean' | 'home' | 'proof' | 'give';
export const STOPS: { id: StopId; name: string; word: string; color: string; year?: number }[] = [
  { id: 'start', name: 'Start', word: 'Carbon Sense', color: '#FFCB1F' },
  { id: 'now', name: 'Right now', word: 'Right now', color: '#4CC3F7' },
  { id: 'wasted', name: 'Wasted', word: 'Wasted', color: '#FF6A4D', year: 2024 },
  { id: 'clean', name: 'Clean hours', word: 'Clean hours', color: '#9BE03C' },
  { id: 'home', name: 'At home', word: 'At home', color: '#FFFFFF' },
  { id: 'proof', name: 'Proof', word: 'Proved', color: '#3ED6A8' },
  { id: 'give', name: 'Give back', word: 'Give back', color: '#FF93C9' },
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
