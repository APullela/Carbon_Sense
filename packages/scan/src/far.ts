import type { Node } from 'web-tree-sitter';
import { readAskers } from './code.ts';
import type { Lang, RuleId } from './types.ts';
/** A function that asks the web or a database each time it's called, and the file it's in. */
export type Far = { rule: RuleId; line: number; file: string; name: string };
type File = { path: string; text: string; lang: Lang };
const folder = (p: string) => p.split('/').slice(0, -1),
  JS = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.cts'];
/** `a/b/../c` is `a/c`. Nothing when it leaves the project. */
function tidy(parts: string[]): string | null {
  const o: string[] = [];
  for (const p of parts)
    if (p === '..') {
      if (!o.length) return null;
      o.pop();
    } else if (p && p !== '.') o.push(p);
  return o.join('/');
}
/** Follows a name from the file that calls it to the file it's written in. Only `import` lines count, and only files of this project. */
export function follow(files: File[], parse: <T>(f: File, use: (root: Node) => T) => T | null) {
  const by = new Map(files.map((f) => [f.path, f])),
    ends = new Map<string, string[]>(),
    asked = new Map<string, Map<string, { rule: RuleId; line: number }>>(),
    brought = new Map<string, Map<string, { path: string; name: string }>>();
  for (const f of files) {
    const k = f.path.split('/').at(-1)!;
    ends.set(k, [...(ends.get(k) ?? []), f.path]);
  }
  /** The file whose path ends like this, closest to the one that asks. Two that are equally close could both be meant. */
  const ending = (tails: string[], from: string): string | null => {
    const near = (p: string) => {
      const a = folder(p),
        b = folder(from);
      let i = 0;
      while (i < a.length && a[i] === b[i]) i++;
      return i;
    };
    const l = tails
      .flatMap((t) => (ends.get(t.split('/').at(-1)!) ?? []).filter((p) => p === t || p.endsWith(`/${t}`)))
      .sort((a, b) => near(b) - near(a) || a.length - b.length);
    if (l.length > 1 && near(l[0]!) === near(l[1]!)) return null;
    return l[0] ?? null;
  };
  const python = (mod: string, from: string): string | null => {
    const dots = /^\.*/.exec(mod)![0].length,
      path = mod.slice(dots).split('.').filter(Boolean);
    if (dots) {
      const at = folder(from);
      if (dots - 1 > at.length) return null;
      const p = [...at.slice(0, at.length - (dots - 1)), ...path].join('/');
      return [`${p}.py`, `${p}/__init__.py`].find((x) => by.has(x)) ?? null;
    }
    const p = path.join('/');
    return ending([`${p}.py`, `${p}/__init__.py`], from);
  };
  const script = (mod: string, from: string): string | null => {
    const tries = (p: string) => [
      p,
      ...JS.map((e) => p + e),
      p.replace(/\.js$/, '.ts'),
      ...JS.map((e) => `${p}/index${e}`),
    ];
    if (/^\.\.?(\/|$)/.test(mod)) {
      const p = tidy([...folder(from), ...mod.split('/')]);
      return p === null ? null : (tries(p).find((x) => by.has(x)) ?? null);
    }
    // `@/lib/db` is a short way to write the project's own folder.
    const own = /^[@~]\/(.+)$/.exec(mod)?.[1];
    return own ? ending(tries(own).slice(1), from) : null;
  };
  const imports = (f: File) => {
    const was = brought.get(f.path);
    if (was) return was;
    const m = new Map<string, { path: string; name: string }>();
    brought.set(f.path, m);
    const add = (as: string, path: string | null, name: string) => {
      if (path && path !== f.path) m.set(as, { path, name });
    };
    if (f.lang === 'python') {
      for (const x of f.text.matchAll(/^[ \t]*from[ \t]+([.\w]+)[ \t]+import[ \t]+(\([^)]*\)|[^\n#]+)/gm)) {
        const here = python(x[1]!, f.path);
        for (const part of x[2]!.replace(/[()\\]|#.*$/gm, ' ').split(',')) {
          const [name, as] = part.trim().split(/\s+as\s+/);
          if (!name || !/^\w+$/.test(name)) continue;
          // `from app import db` can also bring in the whole file app/db.py.
          const file = python(`${x[1]!.replace(/([^.])$/, '$1.')}${name}`, f.path);
          if (file) add(as ?? name, file, '');
          else add(as ?? name, here, name);
        }
      }
      for (const x of f.text.matchAll(/^[ \t]*import[ \t]+([\w.]+)(?:[ \t]+as[ \t]+(\w+))?[ \t]*(?:#.*)?$/gm))
        add(x[2] ?? x[1]!, python(x[1]!, f.path), '');
    } else {
      const some = (list: string, path: string | null) => {
        for (const part of list.split(',')) {
          const [name, as] = part.trim().split(/\s+as\s+|\s*:\s*/);
          if (name && /^\w+$/.test(name)) add(as ?? name, path, name);
        }
      };
      for (const x of f.text.matchAll(
        /\bimport\s+(?:(\w+)\s*,?\s*)?(?:\{([^}]*)\}|\*\s+as\s+(\w+))?\s*from\s*['"]([^'"\n]+)['"]/g,
      )) {
        const path = script(x[4]!, f.path);
        // A default export may be called anything here. As a function, it only counts when it has the same name there.
        if (x[1]) add(x[1], path, x[1]);
        if (x[2]) some(x[2], path);
        if (x[3]) add(x[3], path, '');
      }
      for (const x of f.text.matchAll(
        /\b(?:const|let|var)\s+(?:(\w+)|\{([^}]*)\})\s*=\s*require\(\s*['"]([^'"\n]+)['"]\s*\)/g,
      )) {
        const path = script(x[3]!, f.path);
        if (x[1]) add(x[1], path, x[1]);
        if (x[2]) some(x[2], path);
      }
    }
    return m;
  };
  const asks = (path: string) => {
    let m = asked.get(path);
    if (!m) {
      const f = by.get(path)!;
      asked.set(path, (m = parse(f, (root) => readAskers(root, f.lang, f.text)) ?? new Map()));
    }
    return m;
  };
  /** One file can hand on what it got from another, as `__init__.py` and `index.js` do. */
  const find = (path: string, name: string, deep = 0): Far | null => {
    const a = asks(path).get(name);
    if (a) return { ...a, file: path, name };
    const on = imports(by.get(path)!).get(name);
    return on && on.name && deep < 3 ? find(on.path, on.name, deep + 1) : null;
  };
  return (f: File) => {
    const m = imports(f);
    /** `get_user`, `db.get_user` or, after `self.db = Database()`, `self.db.get_user`. */
    return (call: string): Far | null => {
      if (!m.size) return null;
      const x = /^(?:(.+)\.)?(\w+)$/.exec(call);
      if (!x) return null;
      const [, of, name] = x;
      if (!of) {
        const at = m.get(name!);
        return at?.name ? find(at.path, at.name) : null;
      }
      const at =
        m.get(of) ??
        m.get(
          new RegExp(`(?<![\\w.])${of.replace(/[^\w]/g, '\\$&')}\\s*(?::[^=\\n]+)?=\\s*(?:new\\s+)?(\\w+)\\(`).exec(
            f.text,
          )?.[1] ?? '',
        );
      return at ? find(at.path, name!) : null;
    };
  };
}
