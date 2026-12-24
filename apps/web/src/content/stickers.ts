export const COLORS = {
  yellow: { name: 'Yellow', fill: '#F7C843' },
  sand: { name: 'Sand', fill: '#EFE3B8' },
  green: { name: 'Green', fill: '#2E7F5E' },
  mint: { name: 'Mint', fill: '#CFE0D5' },
  white: { name: 'White', fill: '#FFFFFF' },
  brick: { name: 'Brick', fill: '#D4552B' },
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
/** A club from before the colors were renamed still opens. */
export const colorOf = (c: string) => COLORS[c as Color] ?? COLORS.yellow;
export const stickerName = (s: { color: Color; animal: Animal }) => `${colorOf(s.color).name} ${ANIMALS[s.animal]}`;
/** Six letters, without the ones people mix up. */
export const LETTERS = 'ABCDEFGHJKLMNPQRTUVWXY';
export const cleanCode = (s: string) =>
  s
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 6);
