export const COLORS = {
  yellow: { name: 'Peach', fill: '#FFAE7D' },
  sand: { name: 'Sand', fill: '#E2DDD3' },
  green: { name: 'Green', fill: '#1F9C78' },
  mint: { name: 'Mint', fill: '#A6E3D2' },
  white: { name: 'White', fill: '#FFFFFF' },
  brick: { name: 'Orange', fill: '#FF6B2B' },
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
