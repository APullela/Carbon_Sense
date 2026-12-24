/** Turn this on only after the owner has published the helper on npm. Until then `npx carbonsense` finds nothing, so the site must not tell people to type it by itself. */
export const PUBLISHED = false;
export const REPO = 'https://github.com/APullela/Carbon_Sense';
export const SETUP: { cmd: string; does: string }[] = [
  { cmd: `git clone ${REPO}.git`, does: 'Copies CarbonSense onto your computer.' },
  { cmd: 'cd Carbon_Sense', does: 'Goes into its folder.' },
  { cmd: 'npm install', does: 'Gets the pieces it needs. This takes about a minute.' },
];
export const OPEN = PUBLISHED ? 'npx carbonsense' : 'npm run helper -- ../my-project';
export const OPEN_DOES = PUBLISHED
  ? 'Type this inside your project’s folder. It opens this page for that folder.'
  : 'Opens this page for one of your folders. Change ../my-project to where yours is.';

/** Waits for clean hours, then runs a command. Two dashes come first when npm passes the words on. */
export const RUN = PUBLISHED ? 'npx carbonsense run' : 'npm run helper -- run --in ~/my-project';
