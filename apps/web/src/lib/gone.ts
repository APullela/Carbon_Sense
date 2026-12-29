/** Some parts of a page load only when they're needed. After the site is updated, a page that was already open asks for parts that are gone. */
export const gone = (e: unknown) =>
  e instanceof Error &&
  (e.name === 'ChunkLoadError' || /load chunk|dynamically imported module|importing a module script/i.test(e.message));
export const GONE = 'A part of this page didn’t load. Reload the page and try again.';
/** A piece that is only there for its looks may be missing. The page goes on without it. */
export const noLooks = (): ((_: object) => null) => () => null;
