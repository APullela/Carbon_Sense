export const COLORS = {
  sun: { name: 'Yellow', fill: '#FFC24A' },
  sky: { name: 'Blue', fill: '#5FB0E5' },
  pink: { name: 'Pink', fill: '#F28FB1' },
  coral: { name: 'Orange', fill: '#F0674A' },
  mint: { name: 'Mint', fill: '#58C79A' },
  lime: { name: 'Lime', fill: '#A8CF5A' },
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
