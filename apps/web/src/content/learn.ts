export type Lesson = {
  id: string;
  title: string;
  words: string;
  try: { label: string; href: string };
  sources: { name: string; url: string }[];
  /** When somebody last looked at the sources, if it wasn't on the day below. */
  checked?: string;
};
/** Every lesson is three sentences or fewer. All sources opened and read December 23, 2026. */
export const CHECKED = 'December 23, 2026';
/** Grams of CO₂ for one kilowatt-hour over a plant's whole life, the middle of many studies. */
export const FUELS = [
  { id: 'coal', name: 'Coal', grams: 820 },
  { id: 'gas', name: 'Gas', grams: 490 },
  { id: 'nuclear', name: 'Nuclear', grams: 12 },
  { id: 'wind', name: 'Wind', grams: 11 },
] as const;
/** Percent of the electricity Virginians used in 2024. The rest is small things. */
export const MIX = { gas: 41, nuclear: 20, solar: 5, bought: 31 };
/** Hampton Roads: up to this many inches in ten years. */
export const SEA = { inches: 5 };
export const LESSONS: Lesson[] = [
  {
    id: 'carbon',
    title: 'Where does the power come from?',
    words:
      'Burning coal, oil and gas lets out carbon dioxide, a gas that traps heat. We count it in grams for each kilowatt-hour, which is what a microwave uses in about an hour.',
    try: { label: 'See Virginia’s next 24 hours', href: '/clean-hours' },
    sources: [
      {
        name: 'IPCC, Annex III, table A.III.2 (2014)',
        url: 'https://www.ipcc.ch/site/assets/uploads/2018/02/ipcc_wg3_ar5_annex-iii.pdf',
      },
    ],
  },
  {
    id: 'virginia',
    title: 'How much of Virginia runs on sun?',
    words:
      'These 100 lights are all the electricity Virginians used in 2024. A state law from 2020 says Dominion Energy’s power must come from clean sources by 2045, and Appalachian Power’s by 2050.',
    try: { label: 'Pick a cleaner hour at home', href: '/home' },
    sources: [
      {
        name: 'Virginia Energy Plan (2026), page 25 of the file',
        url: 'https://energy.virginia.gov/public/documents/Virginia%20Energy%20Plan/2026%20Virginia%20Energy%20Plan%20-For%20Publishing.pdf',
      },
    ],
  },
  {
    id: 'why',
    title: 'Why does it matter here?',
    words:
      'Warmer water takes up more room, and in Hampton Roads the land is sinking too. The sea there rises up to 5 inches every ten years, the fastest on the East Coast.',
    try: { label: 'Join people who work on it', href: '/#give' },
    sources: [
      {
        name: 'NASA, Hampton Roads project',
        url: 'https://www.nasa.gov/langley/science/nasa-hampton-roads-coastal-resilience-project/',
      },
    ],
  },
  {
    id: 'code',
    title: 'What does code have to do with it?',
    words:
      'Every line of code runs on a chip, and the chip runs on electricity. In well-known projects, 1 in 13 checks looked at files that had already passed. In small ones it was the same.',
    try: { label: 'Find the repeats in a project', href: '/repeats' },
    sources: [
      { name: 'Our count of 44 projects', url: '/how-we-know#count' },
      { name: 'our count of small ones', url: '/how-we-know#small' },
    ],
    checked: 'December 25, 2026',
  },
  {
    id: 'helps',
    title: 'Which fix really helps?',
    words:
      'Some fixes look clever and change nothing. We measured three on Lemonade, our sample project, and only one made a real difference.',
    try: { label: 'Scan your own code', href: '/scan' },
    sources: [{ name: 'Our own measurements', url: '/how-we-know#sample' }],
  },
];
