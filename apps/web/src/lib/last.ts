import { cell, store } from './env';
/** The project somebody looked up last, so the end of the first page can write its name. It stays in this browser. */
export const lastCell = cell('');
export const readLast = () => lastCell.set(store.get('cs-last') ?? '');
export function keepLast(repo: string) {
  store.set('cs-last', repo);
  lastCell.set(repo);
}
