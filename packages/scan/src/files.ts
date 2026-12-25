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
          : e === 'java'
            ? 'java'
            : null;
}
/** Files that remember the exact packages of a project. We only need to know that they're there. */
export const isLock = (path: string) =>
  !SKIP.test(path) &&
  /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|poetry\.lock|Gemfile\.lock)$/.test(path);
/** Tests ask a server or build text in loops on purpose, and only now and then. */
export const isTest = (path: string) =>
  /(^|\/)(tests?|__tests__|specs?|e2e|cypress|bench(marks?)?)\/|(^|\/)(test_\w+|\w+_test|conftest)\.py$|\.(test|spec|bench)\.[cm]?[jt]sx?$|(^|\/)(Test[A-Z]\w*|\w+(Test|Tests|IT))\.java$/.test(
    path,
  );
export const wanted = (path: string, size: number) => !SKIP.test(path) && size <= MB && langOf(path) !== null;
/**
 * Many projects keep whole libraries in a folder such as `static` or `plugins`. Their first lines give a version and a license, or ask which
 * kind of page loads them. You can't tidy those: the next update would undo it.
 */
export function copied(path: string, text: string) {
  if (
    !/\.[cm]?jsx?$/.test(path) ||
    !/(^|\/)(static|public|assets?|plugins?|libs?|js|scripts?|resources|third[-_]?party|wwwroot)\//i.test(path)
  )
    return false;
  const top = text.slice(0, 1500),
    note = /^[\s;!]*\/\*([\s\S]*?)\*\//.exec(top)?.[1] ?? '',
    // "Apache License, Version 2.0" is the version of the license, not of the file.
    said = note.replace(/(licen[sc]es?|gpl|mpl|apache|mit)[\s,/-]*(version|v\.?)?\s*\d[\d.]*/gi, 'license');
  return (
    (/licen[sc]e|copyright|©|\(c\)/i.test(note) && /\bv?\d+\.\d+\.\d+\b|\bv\d+\.\d+\b/.test(said)) ||
    (/typeof exports/.test(top) && /define\.amd/.test(top))
  );
}
/** One very long line means a machine wrote it. */
export const minified = (t: string) => t.length > 5000 && t.length / (t.split('\n').length || 1) > 300;
