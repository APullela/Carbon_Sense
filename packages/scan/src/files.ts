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
  /(^|\/)(tests?|__tests__|specs?|e2e|cypress|bench(marks?)?)\/|(^|\/)(tests?|tests?_\w+|\w+_tests?|conftest)\.py$|\.(test|spec|bench)\.[cm]?[jt]sx?$|(^|\/)tests?\.[cm]?[jt]sx?$|(^|\/)scripts?\/tests?[-_][\w-]+\.\w+$|(^|\/)([\w-]+[-_])?(smoke|load)[-_]?tests?\.\w+$|(^|\/)([\w-]+[-_])?bench(mark)?s?\.\w+$|(^|\/)(Test[A-Z]\w*|\w+(Test|Tests|IT))\.java$/.test(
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
/** Languages people write programs in that we can't read, by the end of a file's name. */
const OTHERS: Record<string, string> = {
  'c h cc cpp cxx hh hpp hxx ino': 'C and C++',
  cs: 'C#',
  dart: 'Dart',
  'ex exs': 'Elixir',
  el: 'Emacs Lisp',
  gd: 'GDScript',
  go: 'Go',
  hs: 'Haskell',
  jl: 'Julia',
  ipynb: 'notebooks',
  'kt kts': 'Kotlin',
  lua: 'Lua',
  php: 'PHP',
  r: 'R',
  rb: 'Ruby',
  rs: 'Rust',
  scala: 'Scala',
  svelte: 'Svelte',
  swift: 'Swift',
  vue: 'Vue',
  zig: 'Zig',
};
const OTHER = new Map(Object.entries(OTHERS).flatMap(([ends, name]) => ends.split(' ').map((e) => [e, name] as const)));
/**
 * The language most of a project is written in, when that's one we can't read. "Nothing wastes work" would be a big word after reading two
 * files next to a thousand others.
 */
export function mostlyIn(paths: string[]): { lang: string; files: number } | null {
  const n = new Map<string, number>();
  let ours = 0;
  for (const p of paths) {
    if (SKIP.test(p)) continue;
    const l = langOf(p),
      o = OTHER.get(/\.(\w+)$/.exec(p)?.[1]?.toLowerCase() ?? '');
    if (l && l !== 'actions') ours++;
    else if (o) n.set(o, (n.get(o) ?? 0) + 1);
  }
  const top = [...n].sort((a, b) => b[1] - a[1])[0];
  return top && top[1] > ours ? { lang: top[0], files: top[1] } : null;
}
