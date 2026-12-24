/** What other people measured, next to the 6 watts our meter uses. Only things we opened and read, on December 23, 2026. */
export type Study = {
  id: string;
  what: string;
  /** Watts, lowest and highest. */
  from: number;
  to: number;
  says: string;
  leaves: string;
  name: string;
  url: string;
  ours?: true;
};
export const STUDIES: Study[] = [
  {
    id: 'core',
    what: 'One busy fast core in a 2024 Mac mini',
    from: 1.3,
    to: 3,
    says: 'Each extra busy core added 1.3 to 3 watts, depending on the kind of math.',
    leaves: 'One person’s careful test on one computer, not checked by other scientists. It counts the cores only.',
    name: 'The Eclectic Light Company, November 2024',
    url: 'https://eclecticlight.co/2024/11/25/inside-m4-chips-cpu-power-energy-and-mystery/',
  },
  {
    id: 'ours',
    what: 'What our meter uses',
    from: 6,
    to: 6,
    says: 'Our own pick, between one core and a whole laptop.',
    leaves: 'It’s a guess for every computer at once, so it’s wrong for most of them.',
    name: 'Our code, watts.ts',
    url: 'https://github.com/APullela/Carbon_Sense/blob/main/apps/web/src/lib/watts.ts',
    ours: true,
  },
  {
    id: 'laptop',
    what: 'A whole laptop, while somebody browses',
    from: 9.17,
    to: 12.43,
    says: 'Ten people used four laptops. The average was 10.15 watts, screen and all.',
    leaves: 'Phones, desktop computers, video, and the servers at the other end.',
    name: 'Kirkeby and Lagermann, Roskilde University, 2025',
    url: 'https://arxiv.org/abs/2510.12566v2',
  },
  {
    id: 'models',
    what: 'What two carbon calculators assume',
    from: 15,
    to: 22,
    says: 'The same paper found that one calculator assumes 15 watts for a laptop and another 22, both more than it measured.',
    leaves: 'These are assumptions, not measurements.',
    name: 'Kirkeby and Lagermann, Roskilde University, 2025',
    url: 'https://arxiv.org/abs/2510.12566v2',
  },
];
/** Why counting busy time is a fair way to compare two pieces of code. */
export const TIME = {
  says: 'energy consumed is directly proportional to execution time, and independent of the choice of programming language',
  name: 'van Kempen, Kwon, Nguyen and Berger, 2025',
  url: 'https://arxiv.org/html/2410.05460v4',
};
/** The lowest core and the average laptop: the honest edges of our number. */
export const LOW = 1.3,
  HIGH = 10.15;
/** What one run of an automatic check costs. The middle run took far less, 0.8 Wh, so a few long ones pull the average up. */
export const CI = {
  name: 'Perez and others, 2024',
  url: 'https://arxiv.org/html/2410.15816v2',
};
/** All public projects on GitHub in 2024, in tonnes. The authors give one likely number and two far ends. */
export const ALL = {
  name: 'Saavedra and others, 2025',
  url: 'https://arxiv.org/html/2510.26413v2',
  tonnes: 457,
  low: 151,
  high: 995,
};
/** Tonnes of CO₂ from a typical car in a year. */
export const CAR = {
  tonnes: 4.6,
  url: 'https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle',
};
