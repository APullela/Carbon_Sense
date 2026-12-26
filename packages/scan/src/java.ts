/** Java, with fewer rules than the other languages: only those that were nearly always right in real projects. */
import type { Node } from 'web-tree-sitter';
import type { Raw } from './code.ts';
type Loop = { node: Node; few: number | null; vars: Set<string> };
const each = (n: Node, f: (x: Node) => void) => {
  const todo: Node[] = [n];
  for (let x = todo.pop(); x; x = todo.pop()) {
    f(x);
    const c = x.namedChildren;
    for (let i = c.length - 1; i >= 0; i--) if (c[i]) todo.push(c[i]!);
  }
};
const any = (n: Node | null | undefined, f: (x: Node) => boolean) => {
  let yes = false;
  if (n) each(n, (x) => void (yes ||= f(x)));
  return yes;
};
const kids = (n: Node) => n.namedChildren.filter((x): x is Node => !!x && !/comment/.test(x.type));
const names = (n: Node | null | undefined) => {
  const s = new Set<string>();
  if (n) each(n, (x) => void (x.type === 'identifier' && s.add(x.text)));
  return s;
};
const LOOP = /^(for|enhanced_for|while|do)_statement$/,
  OWN = /^(method_declaration|constructor_declaration|lambda_expression|class_body)$/,
  /** On a robot such a loop holds the motor until it's there. */
  ROBOT = /^import\s+(com\.qualcomm|edu\.wpi|org\.firstinspires|com\.arcrobotics|lejos)\b/m,
  /** A loop that waits for a person, or for the next visitor of a server, is as slow as they are. */
  WAITS =
    /^(nextLine|nextInt|nextDouble|nextFloat|nextBoolean|nextLong|next|readLine|accept|take|showInputDialog|showOptionDialog|showConfirmDialog|readObject|readUTF)$/;
const call = (n: Node) => n.childForFieldName('name')?.text ?? '',
  on = (n: Node) => n.childForFieldName('object')?.text.replace(/\s+/g, '') ?? '',
  args = (n: Node) => {
    const a = n.childForFieldName('arguments');
    return a ? kids(a) : [];
  };
export function readJava(root: Node, text: string): Raw[] {
  const out: Raw[] = [],
    robot = ROBOT.test(text),
    /** Names that are given a value once, and that value. */
    given = new Map<string, Node | null>(),
    /** What kind of thing a name is, as in `String text`. */
    kind = new Map<string, string>();
  each(root, (n) => {
    if (n.type === 'variable_declarator') {
      const k = n.childForFieldName('name')?.text ?? '';
      given.set(k, given.has(k) ? null : n.childForFieldName('value'));
      kind.set(k, n.parent?.childForFieldName('type')?.text ?? '');
    } else if (n.type === 'formal_parameter')
      kind.set(n.childForFieldName('name')?.text ?? '', n.childForFieldName('type')?.text ?? '');
    else if (n.type === 'assignment_expression') given.set(n.childForFieldName('left')?.text ?? '', null);
  });
  const num = (n: Node | null | undefined): number | null => {
      if (!n) return null;
      if (/integer_literal|floating_point_literal/.test(n.type)) return Number(n.text.replace(/[_lLfFdD]/g, ''));
      return n.type === 'identifier' ? num(given.get(n.text)) : null;
    },
    /** How many items, if the code says so itself. */
    count = (n: Node | null | undefined): number | null => {
      if (!n) return null;
      if (n.type === 'identifier') return count(given.get(n.text));
      if (n.type === 'array_initializer') return kids(n).length;
      if (n.type === 'array_creation_expression') {
        const v = n.childForFieldName('value');
        return v ? kids(v).length : num(kids(n).find((x) => x.type === 'dimensions_expr')?.namedChildren[0]);
      }
      if (n.type === 'method_invocation' && /^(List|Set|Arrays)$/.test(on(n)) && /^(of|asList)$/.test(call(n)))
        return args(n).length;
      if (n.type === 'method_invocation' && call(n) === 'values' && /^[A-Z]\w*$/.test(on(n))) return 10; // an enum
      return null;
    },
    loopOf = (n: Node): Loop | null => {
      if (!LOOP.test(n.type)) return null;
      if (n.type === 'enhanced_for_statement')
        return {
          node: n,
          few: count(n.childForFieldName('value')),
          vars: new Set([n.childForFieldName('name')?.text ?? '']),
        };
      if (n.type !== 'for_statement') return { node: n, few: null, vars: new Set() };
      const c = n.childForFieldName('condition'),
        to = c?.type === 'binary_expression' ? c.childForFieldName('right') : null;
      return {
        node: n,
        few: /\.length$/.test(to?.text ?? '') ? count(given.get(to!.text.replace(/\.length$/, '')) ?? null) : num(to),
        vars: names(n.childForFieldName('init')),
      };
    };
  /** Everything in a loop that gets a new value there. */
  const moving = (l: Loop) => {
    const s = new Set(l.vars);
    each(l.node, (n) => {
      if (n.type === 'variable_declarator') s.add(n.childForFieldName('name')?.text ?? '');
      if (n.type === 'enhanced_for_statement') s.add(n.childForFieldName('name')?.text ?? '');
      if (n.type === 'assignment_expression') for (const x of names(n.childForFieldName('left'))) s.add(x);
      if (n.type === 'update_expression') for (const x of names(n)) s.add(x);
    });
    return s;
  };
  const waits = (l: Loop) =>
      any(l.node.childForFieldName('body'), (x) => x.type === 'method_invocation' && WAITS.test(call(x))),
    /** It leaves the loop after the first one that works. */
    leaves = (n: Node, l: Loop) =>
      any(
        l.node.childForFieldName('body'),
        (x) =>
          /^(break|return)_statement$/.test(x.type) &&
          x.startIndex > n.endIndex &&
          /^(if_statement|block)$/.test(x.parent?.type ?? '') &&
          x.parent?.parent?.type !== 'catch_clause',
      ),
    /** `for` and `while (rows.next())` go through a list. Any other `while` waits for something. */
    list = (l: Loop) =>
      /^(for|enhanced_for)_statement$/.test(l.node.type) ||
      /\.next\(\)/.test(l.node.childForFieldName('condition')?.text ?? '');
  /** Questions to a database or to another computer. */
  const asks = (n: Node): 'n-plus-one-query' | 'network-in-loop' | null => {
    if (n.type !== 'method_invocation') return null;
    const f = call(n),
      o = on(n);
    if (f === 'executeQuery' || (f === 'getConnection' && /DriverManager$/.test(o))) return 'n-plus-one-query';
    if (
      /(^|\.)\w*(Repository|Repo|Dao|DAO)$/.test(o) &&
      /^(find(By\w+|One|ById)?|get(One|ById|By\w+)|existsBy\w+|countBy\w+|save)$/.test(f)
    )
      return 'n-plus-one-query';
    // Spring's `jdbcTemplate.update("INSERT …", …)`, whatever it is called: the words say what it is.
    if (
      /^(update|query|queryFor\w+|execute)$/.test(f) &&
      /^"+\s*(select|insert|update|delete|with)\s/i.test(args(n)[0]?.text ?? '')
    )
      return 'n-plus-one-query';
    if (/^(openStream|openConnection)$/.test(f) && !args(n).length) return 'network-in-loop';
    if (f === 'send' && /client$/i.test(o) && args(n).length === 2) return 'network-in-loop';
    if (/restTemplate$/i.test(o) && /^(get|post|put|patch|delete|exchange)/.test(f)) return 'network-in-loop';
    if (f === 'execute' && /newCall\(/.test(o)) return 'network-in-loop';
    if (/^(get|post|execute)$/.test(f) && /^(org\.jsoup\.)?Jsoup\.connect\(/.test(o)) return 'network-in-loop';
    return null;
  };
  const firsts = new Map<string, Raw>(),
    add = (r: Raw, l: Loop) => {
      const id = `${r.rule} ${l.node.id}`,
        was = firsts.get(id),
        line = r.node.startPosition.row + 1;
      if (!was) {
        firsts.set(id, r);
        out.push(r);
      } else if (line !== was.node.startPosition.row + 1 && !was.also?.includes(line)) (was.also ??= []).push(line);
    };
  /** A loop with nothing in it but looking and a short pause. */
  const poll = (n: Node) => {
    const c = n.childForFieldName('condition'),
      body = n.childForFieldName('body');
    if (robot || !c || !body || /^\(\s*true\s*\)$/.test(c.text)) return;
    // Each question takes the next piece. That's work and not waiting.
    if (
      any(
        c,
        (x) =>
          /^(assignment|update)_expression$/.test(x.type) ||
          (x.type === 'method_invocation' &&
            !/^(is|has|get|can|should|contains|equals|size|length|exists|currentTimeMillis|nanoTime|incomplete)/.test(
              call(x),
            )),
      )
    )
      return;
    let pause = 1000;
    const only = (x: Node): boolean => {
      if (x.type === 'block') return kids(x).every(only);
      if (x.type === 'try_statement') return !!x.childForFieldName('body') && only(x.childForFieldName('body')!);
      if (x.type === ';' || x.type === 'continue_statement') return true;
      const e = x.type === 'expression_statement' ? kids(x)[0] : null;
      if (e?.type !== 'method_invocation') return false;
      if (/^(onSpinWait|yield)$/.test(call(e))) return true;
      if (!/^(sleep|delay)$/.test(call(e))) return false;
      const ms = num(args(e)[0]);
      if (ms === null || /SECONDS|MINUTES/.test(on(e))) return false;
      pause = ms;
      return ms < 1000;
    };
    const empty =
      body.type === ';' || !any(body, (x) => x.type === 'method_invocation' || x.type === 'continue_statement');
    if (body.type === 'block' ? !kids(body).every(only) : !only(body)) return;
    // Waiting for a time to come, with a pause, ends by itself.
    if (!empty && /currentTimeMillis|nanoTime/.test(c.text)) return;
    out.push({ rule: 'busy-polling', node: n, sure: empty || pause < 200 ? 'high' : 'medium' });
  };
  type Asker = { rule: Raw['rule']; line: number; node: Node };
  let asking: Map<string, Asker | null> | null = null;
  const told = new Set<string>();
  /** Methods in this file that ask once each time they're called, and don't remember the answer. */
  const askers = () => {
    const m = new Map<string, Asker | null>();
    each(root, (x) => {
      if (x.type !== 'method_declaration') return;
      const name = x.childForFieldName('name')?.text ?? '';
      // Two methods with one name: we can't tell which one is meant.
      if (m.has(name)) return void m.set(name, null);
      m.set(name, null);
      if (/cache|memo/i.test(x.text)) return;
      const seek = (y: Node) => {
        if (m.get(name) || LOOP.test(y.type) || (OWN.test(y.type) && y.id !== x.id)) return;
        const rule = asks(y);
        if (rule) m.set(name, { rule, line: y.startPosition.row + 1, node: x });
        else kids(y).forEach(seek);
      };
      const body = x.childForFieldName('body');
      if (body) seek(body);
    });
    return m;
  };
  /** `fib(n - 1) + fib(n - 2)` works the same numbers out over and over, unless it keeps them somewhere. */
  const twice = (n: Node) => {
    const name = n.childForFieldName('name')?.text ?? '';
    if (/memo|cache|\bmap\b|\[/i.test(n.text)) return;
    const again = (x: Node) =>
      x.type === 'method_invocation' &&
      call(x) === name &&
      /^(this)?$/.test(on(x)) &&
      args(x).some((q) => /^\w+\s*-\s*\d+$/.test(q.text));
    if (
      any(n.childForFieldName('body'), (x) => {
        if (x.type !== 'binary_expression') return false;
        const l = x.childForFieldName('left'),
          r = x.childForFieldName('right');
        return any(l, again) && any(r, again);
      })
    )
      out.push({ rule: 'uncached-recompute', node: n, sure: 'high' });
  };
  const visit = (n: Node, loops: Loop[]) => {
    if (n.type === 'method_declaration') twice(n);
    if (OWN.test(n.type)) loops = [];
    const loop = loopOf(n);
    if (loop && /^(while|do)_statement$/.test(n.type)) poll(n);
    const many = loops.filter((l) => l.few === null || l.few > 20),
      M = many.at(-1),
      L = loops.at(-1);
    if (M && L) {
      const what = asks(n);
      if (what && list(M) && !loops.some(waits) && !leaves(n, M) && !/attempt|retr|tries/i.test([...M.vars].join()))
        add({ rule: what, node: n, sure: /save|^get/.test(call(n)) ? 'medium' : 'high' }, M);
      const own = n.type === 'method_invocation' && /^(this)?$/.test(on(n)) ? call(n) : '',
        there =
          own && args(n).some((a) => [...names(a)].some((x) => M.vars.has(x))) ? (asking ??= askers()).get(own) : null;
      if (
        there &&
        !told.has(own) &&
        /^(for|enhanced_for)_statement$/.test(M.node.type) &&
        !loops.some(waits) &&
        !leaves(n, M) &&
        !(n.startIndex >= there.node.startIndex && n.endIndex <= there.node.endIndex)
      ) {
        told.add(own);
        add({ rule: there.rule, node: n, sure: 'medium', inside: { name: own, line: there.line } }, M);
      }
      if (n.type === 'method_invocation' && call(n) === 'compile' && /(^|\.)Pattern$/.test(on(n))) {
        const m = moving(L);
        if (
          args(n).length &&
          !args(n).some((a) => [...names(a)].some((x) => m.has(x)) || any(a, (x) => x.type === 'method_invocation'))
        )
          out.push({ rule: 'regex-in-loop', node: n, sure: 'high' });
      }
      if (n.type === 'assignment_expression') {
        const to = n.childForFieldName('left'),
          from = n.childForFieldName('right'),
          more =
            n.childForFieldName('operator')?.text === '+=' ||
            (from?.type === 'binary_expression' && from.text.replace(/\s+/g, '').startsWith(`${to?.text}+`));
        // Reading a file of any length, or a list in a list. A short list is nothing to save.
        const reads = /readLine\(|\.hasNext|\.read\(|\.next\(\)/.test(
          M.node.childForFieldName('condition')?.text ?? '',
        );
        if (
          more &&
          to?.type === 'identifier' &&
          kind.get(to.text) === 'String' &&
          (reads || many.length > 1) &&
          !loops.some((l) => /^for/.test(l.node.type) && l.few !== null && l.few <= 100)
        ) {
          // Text that starts again inside the loop stays short.
          const l = reads ? M : many.at(-2)!;
          if (
            !any(
              l.node,
              (x) =>
                (x.type === 'variable_declarator' && x.childForFieldName('name')?.text === to.text) ||
                (x.type === 'assignment_expression' &&
                  x.childForFieldName('left')?.text === to.text &&
                  /_literal$/.test(x.childForFieldName('right')?.type ?? '') &&
                  x.childForFieldName('operator')?.text === '='),
            )
          )
            add({ rule: 'string-concat-loop', node: n, sure: 'medium' }, l);
        }
      }
    }
    for (const c of kids(n)) {
      const head = loop && c.id !== n.childForFieldName('body')?.id;
      visit(c, loop && !head ? [...loops, loop] : loops);
    }
  };
  visit(root, []);
  return out;
}
