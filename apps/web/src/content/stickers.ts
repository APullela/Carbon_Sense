export const COLORS = {
  sun: { name: 'Yellow', fill: '#FFCB1F' },
  sky: { name: 'Blue', fill: '#4CC3F7' },
  pink: { name: 'Pink', fill: '#FF93C9' },
  coral: { name: 'Orange', fill: '#FF6A4D' },
  mint: { name: 'Mint', fill: '#3ED6A8' },
  lime: { name: 'Lime', fill: '#9BE03C' },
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
