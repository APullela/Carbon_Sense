export const COLORS = {
  orange: { name: 'Orange', fill: '#FF8A5C' },
  peach: { name: 'Peach', fill: '#FFD0BA' },
  blue: { name: 'Blue', fill: '#7CA6DB' },
  ice: { name: 'Ice', fill: '#CFE0F5' },
  white: { name: 'White', fill: '#FFFFFF' },
  steel: { name: 'Steel', fill: '#9FB0C6' },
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
