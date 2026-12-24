export const COLORS = {
  orange: { name: 'Orange', fill: '#EBFF4F' },
  peach: { name: 'Peach', fill: '#F6FFAF' },
  blue: { name: 'Blue', fill: '#6AA8FF' },
  ice: { name: 'Ice', fill: '#C7E1FF' },
  white: { name: 'White', fill: '#FFFFFF' },
  steel: { name: 'Steel', fill: '#7CB4FF' },
} as const;
export const ANIMALS = {
  fox: 'fox',
  owl: 'owl',
  bear: 'bear',
  frog: 'frog',
  crab: 'crab',
  turtle: 'turtle',
  cardinal: 'cardinal',
  fish: 'fish',
} as const;
export type Color = keyof typeof COLORS;
export type Animal = keyof typeof ANIMALS;
export const stickerName = (s: { color: Color; animal: Animal }) => `${COLORS[s.color].name} ${ANIMALS[s.animal]}`;
/** Six letters, without the ones people mix up. */
export const LETTERS = 'ABCDEFGHJKLMNPQRTUVWXY';
export const cleanCode = (s: string) =>
  s
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 6);
