export type Lesson = {
  id: string;
  title: string;
  color: string;
  words: string[];
  try: { text: string; label: string; href: string };
  sources: { name: string; url: string }[];
};
/** Every lesson is under 90 words. All sources opened and read December 23, 2026. */
export const CHECKED = 'December 23, 2026';
export const LESSONS: Lesson[] = [
  {
    id: 'carbon',
    title: 'What is carbon?',
    color: 'var(--color-sun)',
    words: [
      'When people say “carbon”, they mostly mean carbon dioxide, a gas that traps heat. Burning coal, oil and gas lets it out.',
      'For electricity we count grams for each kilowatt-hour. That’s what a microwave uses in about an hour.',
      'Where the power comes from makes the difference. Over a plant’s whole life, coal is about 820 grams for each kilowatt-hour, gas 490, nuclear 12 and wind 11.',
    ],
    try: { text: 'Find the cleanest three hours of the next day.', label: 'Look at the wheel', href: '/#clean' },
    sources: [
      {
        name: 'IPCC, Annex III, table A.III.2 (2014)',
        url: 'https://www.ipcc.ch/site/assets/uploads/2018/02/ipcc_wg3_ar5_annex-iii.pdf',
      },
    ],
  },
  {
    id: 'virginia',
    title: 'Virginia’s grid',
    color: 'var(--color-cool)',
    words: [
      'In 2024, gas made 41% of the electricity Virginians used. Nuclear made 20%, and solar about 5%. Another 31% was bought from other states.',
      'Virginia is part of a big shared grid called PJM. That’s why we say “the grid Virginia is on”.',
      'A 2020 state law says Dominion Energy’s power must come from clean sources by 2045, and Appalachian Power’s by 2050.',
    ],
    try: { text: 'See what powers a computer in Virginia on a typical day.', label: 'Open The problem', href: '/#now' },
    sources: [
      {
        name: 'Virginia Energy Plan (2026), page 25 of the file',
        url: 'https://energy.virginia.gov/public/documents/Virginia%20Energy%20Plan/2026%20Virginia%20Energy%20Plan%20-For%20Publishing.pdf',
      },
      { name: 'PJM, who we are', url: 'https://www.pjm.com/about-pjm/who-we-are/territory-served' },
    ],
  },
  {
    id: 'why',
    title: 'Why it matters',
    color: 'var(--color-mist)',
    words: [
      'Heat-trapping gases warm the planet, and warmer water takes up more room. Hampton Roads has the fastest sea level rise on the East Coast, up to 5 inches every ten years. The sea is rising there while the land sinks.',
      'Smoke matters too. Tiny bits of soot get deep into lungs and can make asthma worse. Children and older people feel it most.',
    ],
    try: { text: 'See how small one load of dishes is, and how big a town is.', label: 'Open At home', href: '/home' },
    sources: [
      {
        name: 'NASA, Hampton Roads project',
        url: 'https://www.nasa.gov/langley/science/nasa-hampton-roads-coastal-resilience-project/',
      },
      {
        name: 'EPA, health effects of particles',
        url: 'https://www.epa.gov/pm-pollution/health-and-environmental-effects-particulate-matter-pm',
      },
    ],
  },
  {
    id: 'code',
    title: 'Code and carbon',
    color: 'var(--color-sun)',
    words: [
      'Every line of code runs on a chip, and the chip runs on electricity. When a computer checks the same files twice, the second time tells nobody anything new. We counted: 1 in 12 checks was like that.',
      'A lot of the world’s code runs here. In 2024, Northern Virginia had about 13% of all the data center space that’s in use anywhere.',
      'Researchers in Roskilde, Denmark, measured laptops while people browsed: about 10 watts for the whole machine. One run is tiny. All of them together aren’t.',
    ],
    try: { text: 'Find the repeats in a project you know.', label: 'Open Repeats', href: '/repeats' },
    sources: [
      {
        name: 'JLARC, Data Centers in Virginia (2024)',
        url: 'https://jlarc.virginia.gov/landing-2024-data-centers-in-virginia.asp',
      },
      { name: 'Our count of 44 projects', url: '/repeats#study' },
      { name: 'Kirkeby and Lagermann, laptop power (2025)', url: 'https://arxiv.org/abs/2510.12566v2' },
    ],
  },
  {
    id: 'helps',
    title: 'What helps',
    color: 'var(--color-cool)',
    words: [
      'Do less work. Skip a check that already passed on the same files. Keep an answer you’ll need again.',
      'Then check. Some fixes that look clever change nothing. We measured three on our sample project, and only one made a real difference.',
      'Move heavy jobs to cleaner hours.',
      'And join in. The biggest changes come from cleaner power plants, and people who build things together get heard.',
    ],
    try: { text: 'Pick one group and do its small task this week.', label: 'Open Give back', href: '/#give' },
    sources: [{ name: 'Our own measurements, on How we know', url: '/how-we-know#sample' }],
  },
];
