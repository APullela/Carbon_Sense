import type { Lang } from './types.ts';
const SKIP =
    /(^|\/)(node_modules|__fixtures__|fixtures|testdata|\.git|\.next|dist|build|out|coverage|venv|\.venv|env|__pycache__|vendor|target|\.tox|site-packages)(\/|$)|\.min\.(js|mjs)$|\.d\.ts$/,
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
/** Files that remember the exact packages of a project. We only need to know that they're there. */
export const isLock = (path: string) =>
  !SKIP.test(path) &&
  /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|poetry\.lock|Gemfile\.lock)$/.test(path);
/** Tests ask a server or build text in loops on purpose, and only now and then. */
export const isTest = (path: string) =>
  /(^|\/)(tests?|__tests__|specs?|e2e|cypress|bench(marks?)?)\/|(^|\/)(test_\w+|\w+_test|conftest)\.py$|\.(test|spec|bench)\.[cm]?[jt]sx?$/.test(
    path,
  );
export const wanted = (path: string, size: number) => !SKIP.test(path) && size <= MB && langOf(path) !== null;
/** One very long line means a machine wrote it. */
export const minified = (t: string) => t.length > 5000 && t.length / (t.split('\n').length || 1) > 300;
