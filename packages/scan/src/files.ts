import type { Lang } from './types.ts';
const SKIP =
    /(^|\/)(node_modules|\.git|\.next|dist|build|out|coverage|venv|\.venv|env|__pycache__|vendor|target|\.tox|site-packages)(\/|$)|\.min\.(js|mjs)$|\.d\.ts$/,
  MB = 1024 * 1024;
export function langOf(path: string): Lang | null {
  if (/(^|\/)\.github\/workflows\/[^/]+\.ya?ml$/.test(path)) return 'actions';
  const e = /\.(\w+)$/.exec(path)?.[1];
  return e === 'py'
    ? 'python'
    : e === 'js' || e === 'mjs' || e === 'cjs' || e === 'jsx'
      ? 'javascript'
      : e === 'ts' || e === 'mts' || e === 'cts'
        ? 'typescript'
        : e === 'tsx'
          ? 'tsx'
          : null;
}
export const wanted = (path: string, size: number) => !SKIP.test(path) && size <= MB && langOf(path) !== null;
/** One very long line means a machine wrote it. */
export const minified = (t: string) => t.length > 5000 && t.length / (t.split('\n').length || 1) > 300;
