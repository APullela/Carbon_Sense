/** Reads the shape of Python, JavaScript and TypeScript with tree-sitter, and looks for the patterns in rules.ts. */
import type { Node } from 'web-tree-sitter';
import type { Far } from './far.ts';
import type { Edit, Finding, Fix, Lang, RuleId } from './types.ts';
export type Raw = {
  rule: RuleId;
  node: Node;
  sure: 'high' | 'medium';
  fix?: Fix | null;
  also?: number[];
  inside?: Inside;
  /** Words that fit this one better than those of its pattern. */
  own?: Own;
};
export type Own = Partial<Pick<Finding, 'why' | 'fineWhen' | 'todo'>>;
const GAME: Own = {
    why: 'Nothing here waits, so the game draws as often as the processor can, thousands of times a second.',
    fineWhen: 'You’re measuring how fast it can go.',
    todo: 'Make a clock with `clock = pygame.time.Clock()`, and put `clock.tick(60)` at the end of the loop.',
  },
  PIN: Own = {
    why: 'It asks the button or pin many thousands of times a second, so the processor can’t go to sleep.',
    todo: 'Put `time.sleep(0.05)` in the loop. Nobody notices a twentieth of a second. Better still, let the pin call a function when it changes.',
  },
  MODEL_WORDS: Own = {
    why: 'Loading a trained model takes far longer than asking it something, and this loads the same one every time.',
    fineWhen: 'The loop needs a different model each time.',
    todo: 'Load the model once, above the loop or the function.',
  },
  TABLE_WORDS: Own = {
    why: 'Adding rows this way copies the whole table each time, so twice as many rows mean four times as much work.',
    fineWhen: 'There are only a few rows.',
    todo: 'Put the pieces into a list, and join them once after the loop, as in `pd.concat(pieces)`.',
  },
  ONCE_WORDS: Own = {
    todo: 'Write a function that takes the whole list and asks once, as in `WHERE id IN (…)`. To save many rows, hand them over together, as with `executemany` in Python.',
  },
  DJANGO_WORDS: Own = {
    why: 'It goes to the database once for every row it saves, when one trip could save all of them.',
    fineWhen: 'There are only a few rows, or each `save()` has to start something of its own.',
    todo: 'Put the new or changed objects in a list, and hand them over together after the loop with `bulk_create` or `bulk_update`.',
  },
  FILE_WORDS: Own = {
    why: 'It opens and reads the same file on every trip round the loop.',
    fineWhen: 'Another program changes the file in between.',
    todo: 'Read the file once, above the loop, and keep what’s in it.',
  },
  LIST_WORDS: Own = {
    why: 'The browser takes the whole list apart and builds it again for every piece you add.',
    fineWhen: 'There are only a few pieces.',
    todo: 'Build all of the text first, and set `innerHTML` once after the loop.',
  },
  EFFECT: Own = {
    why: 'Without a second argument, this effect runs after every change on the page. It sends a request, the answer changes the page, and that sends the next one, without an end.',
    fineWhen: 'Something else stops it.',
    todo: 'Give `useEffect` a second argument. `[]` means once, and `[id]` means again when the id changes.',
  },
  VISIT: Own = {
    why: 'It loads the same file again for every visitor.',
    fineWhen: 'The file changes while the site is running.',
    todo: 'Load it once, above the function, when the program starts.',
  },
  STREAMLIT: Own = {
    why: 'Streamlit runs this whole program again after every click, so the same file is loaded again each time.',
    fineWhen: 'The file is tiny, or it changes all the time.',
    todo: 'Load it in a function with `@st.cache_data` above it. For a model, that’s `@st.cache_resource`.',
  };
/** The function that really does it, when the loop only calls that one. */
export type Inside = Finding['inside'];
type Loop = { node: Node; vars: Set<string>; kind: 'for' | 'while'; few: number | null; over: Node | null };
/** Every piece of code under `n`, in reading order. It keeps its own list, because very deep code would run out of room otherwise. */
const all = (n: Node, f: (x: Node) => void) => {
  const todo: Node[] = [n];
  for (let x = todo.pop(); x; x = todo.pop()) {
    f(x);
    const c = x.namedChildren;
    for (let i = c.length - 1; i >= 0; i--) if (c[i]) todo.push(c[i]!);
  }
};
const names = (n: Node | null) => {
  const s = new Set<string>();
  if (n)
    all(n, (x) => {
      if (x.type === 'identifier' || x.type === 'shorthand_property_identifier_pattern') s.add(x.text);
    });
  return s;
};
const some = <T>(a: Iterable<T>, b: Set<T>) => {
  for (const x of a) if (b.has(x)) return true;
  return false;
};
const kids = (n: Node) => n.namedChildren.filter((x): x is Node => !!x && x.type !== 'comment');
const num = (n: Node | null | undefined) => {
  if (!n) return NaN;
  const t = n.text.replace(/_/g, ''),
    power = /^([\d.]+)\s*\*\*\s*([\d.]+)$/.exec(t);
  if (power) return Number(power[1]) ** Number(power[2]);
  if (t.includes('**')) return NaN;
  return /^[\d.]+(e-?\d+)?$/i.test(t)
    ? Number(t)
    : /^[\d.\s*]+$/.test(t)
      ? t.split('*').reduce((a, b) => a * Number(b), 1)
      : NaN;
};

type Asker = { rule: RuleId; node: Node; line: number };
type Ask = (call: string) => Far | null;
export function readCode(root: Node, lang: Lang, text: string, uses: Map<string, number>, far?: Ask): Raw[] {
  return read(root, lang, text, uses, far).out;
}
/** The functions in a file that ask the web or a database each time they're called. */
export function readAskers(root: Node, lang: Lang, text: string) {
  const m = read(root, lang, text, null).askers();
  return new Map([...m].map(([k, { rule, line }]) => [k, { rule, line }]));
}
function read(root: Node, lang: Lang, text: string, uses: Map<string, number> | null, far?: Ask) {
  const py = lang === 'python',
    out: Raw[] = [],
    lines = text.split('\n'),
    consts = new Map<string, Node>(),
    given = new Map<string, Node[]>(),
    assigned = new Map<string, number>();
  const FOR = new Set(['for_statement', 'for_in_statement']),
    WHILE = new Set(['while_statement', 'do_statement']),
    LISTED = new Set(['list_comprehension', 'set_comprehension', 'dictionary_comprehension']),
    FN = new Set([
      'function_definition',
      'function_declaration',
      'method_definition',
      'arrow_function',
      'function_expression',
      'function',
      'generator_function_declaration',
      'lambda',
    ]),
    CALL = py ? 'call' : 'call_expression';
  const left = (n: Node) => n.childForFieldName('left') ?? n.childForFieldName('name'),
    right = (n: Node) => n.childForFieldName('right') ?? n.childForFieldName('value'),
    ASSIGN = new Set([
      'assignment',
      'variable_declarator',
      'assignment_expression',
      'augmented_assignment',
      'augmented_assignment_expression',
    ]);
  all(root, (n) => {
    if (ASSIGN.has(n.type)) {
      const l = left(n),
        r = right(n);
      if (l && l.type === 'identifier') {
        assigned.set(l.text, (assigned.get(l.text) ?? 0) + 1);
        if (r) {
          consts.set(l.text, r);
          given.set(l.text, [...(given.get(l.text) ?? []), r]);
        }
      }
    }
  });
  /** `[1, 2] as const` is the list itself. */
  const bare = (n: Node): Node => {
    while (/^(as_expression|satisfies_expression|parenthesized_expression)$/.test(n.type) && n.namedChildren[0])
      n = n.namedChildren[0];
    return n;
  };
  const value = (n: Node | null | undefined): Node | null =>
    !n ? null : bare(n.type === 'identifier' && assigned.get(n.text) === 1 ? (consts.get(n.text) ?? n) : n);
  const args = (c: Node) => {
      const a = c.childForFieldName('arguments');
      return a ? kids(a) : [];
    },
    fn = (c: Node) =>
      (c.childForFieldName('function') ?? c.childForFieldName('constructor'))?.text.replace(/\s+/g, '') ?? '';
  /** How many items, if the code says so itself. */
  const count = (n: Node | null, deep = 0): number | null => {
    // A name that is given a list written out in full each time is as long as the longest of them.
    const all = n?.type === 'identifier' ? (given.get(n.text) ?? []) : [];
    if (all.length > 1 && all.length === assigned.get(n!.text)) {
      const each = all.map((x) => (/^(list|tuple|set|array)$/.test(x.type) ? count(x, deep + 1) : null));
      return each.includes(null) ? null : Math.max(...(each as number[]));
    }
    const v = value(n);
    // `rows = rows.items()` leads back to itself, so stop after a few steps.
    if (!v || deep > 6) return null;
    if (v.type === 'string' && !/^[a-z]*f/i.test(v.text)) return v.text.length - 2;
    if (['list', 'tuple', 'set', 'array', 'dictionary', 'object'].includes(v.type))
      return kids(v).some((k) => /splat|spread/.test(k.type)) ? null : kids(v).length;
    // `big ? [300, 500] : [10, 25]` and `[[3, 4], [4, 3]][round]`: one of a few short lists. The longest one counts.
    const longest = (l: (Node | null)[]) => {
      const each = l.map((x) => count(x, deep + 1));
      return !each.length || each.includes(null) ? null : Math.max(...(each as number[]));
    };
    if (v.type === 'ternary_expression')
      return longest([v.childForFieldName('consequence'), v.childForFieldName('alternative')]);
    if (v.type === 'subscript_expression' && kids(v)[0]?.type === 'array') return longest(kids(kids(v)[0]!));
    if (v.type === CALL) {
      const f = fn(v),
        a = args(v);
      if (f === 'range') {
        const q = a.map((x) => num(value(x)));
        if (q.some(Number.isNaN)) return null;
        return q.length === 1 ? q[0]! : Math.ceil((q[1]! - q[0]!) / (q[2] ?? 1));
      }
      if (/^(enumerate|reversed|sorted|list|Object\.(keys|entries|values))$/.test(f))
        return count(a[0] ?? null, deep + 1);
      const base =
        v.childForFieldName('function')?.childForFieldName('object') ??
        v.childForFieldName('function')?.childForFieldName('attribute');
      if (/\.(items|keys|values|entries)$/.test(f))
        return count(v.childForFieldName('function')?.namedChildren[0] ?? base ?? null, deep + 1);
    }
    if (v.type === 'subscript' && /\[:\s*\d+\]$/.test(v.text)) return Number(/\[:\s*(\d+)\]$/.exec(v.text)![1]);
    if (v.type === CALL && /\.slice$/.test(fn(v))) {
      const a = args(v).map(num);
      if (a.length === 2 && !a.some(Number.isNaN)) return a[1]! - a[0]!;
    }
    return null;
  };
  const loopOf = (n: Node): Loop | null => {
    if (WHILE.has(n.type)) return { node: n, vars: new Set(), kind: 'while', few: null, over: null };
    // `[ask(x) for x in xs]` goes round as well.
    if (LISTED.has(n.type)) {
      const c = kids(n).filter((x) => x.type === 'for_in_clause'),
        over = c[0]?.childForFieldName('right') ?? null;
      return {
        node: n,
        vars: new Set(c.flatMap((x) => [...names(x.childForFieldName('left'))])),
        kind: 'for',
        few: c.length === 1 ? count(over) : null,
        over,
      };
    }
    if (!FOR.has(n.type)) return null;
    if (n.childForFieldName('right'))
      return {
        node: n,
        vars: names(n.childForFieldName('left')),
        kind: 'for',
        few: count(n.childForFieldName('right')),
        over: n.childForFieldName('right'),
      };
    const said = n.childForFieldName('condition'),
      // `for (;;)` has no end of its own, like `while (true)`.
      c = said?.type === 'empty_statement' ? null : said,
      m = c && /[<>]=?\s*([\w.]+)\s*;?$/.exec(c.text),
      lim = m
        ? Number.isNaN(Number(m[1]))
          ? num(consts.get(m[1]!) && assigned.get(m[1]!) === 1 ? consts.get(m[1]!) : null)
          : Number(m[1])
        : NaN;
    return {
      node: n,
      vars: names(n.childForFieldName('initializer')),
      kind: c ? 'for' : 'while',
      few: Number.isNaN(lim) ? null : lim,
      over: c,
    };
  };
  /** Names that change while the loop runs: assigned, or changed in place. */
  const moved = new Map<number, Set<string>>();
  const moving = (l: Loop) => {
    const known = moved.get(l.node.id);
    if (known) return known;
    const s = new Set(l.vars);
    moved.set(l.node.id, s);
    all(l.node, (n) => {
      if (ASSIGN.has(n.type) || n.type === 'named_expression') for (const x of names(left(n))) s.add(x);
      if (n.type === 'for_in_clause') for (const x of names(n.childForFieldName('left'))) s.add(x);
      if (n.type === 'update_expression' || n.type === 'as_pattern_target') for (const x of names(n)) s.add(x);
      if (FOR.has(n.type))
        for (const x of names(n.childForFieldName('left') ?? n.childForFieldName('initializer'))) s.add(x);
      if (n.type === CALL) {
        const f = fn(n),
          m =
            /^(\w+)\.(append|extend|add|pop|push|remove|insert|update|clear|splice|shift|unshift|sort|reverse|set|delete|discard|setdefault|popleft|appendleft|write|read|readline)$/.exec(
              f,
            );
        if (m) s.add(m[1]!);
      }
    });
    return s;
  };
  const spot = (n: Node, loop: Node) => {
    let s: Node = n;
    while (s.parent && !/^(block|module|statement_block|program)$/.test(s.parent.type) && s.parent.id !== loop.id)
      s = s.parent;
    return s;
  };
  const row = (n: Node) => n.startPosition.row,
    pad = (r: number) => /^\s*/.exec(lines[r] ?? '')![0];
  let every: Set<string> | null = null;
  const everyName = () => (every ??= names(root));
  /** Functions and methods that only look at what they are given. */
  const LOOKS =
      /^(len|sum|min|max|sorted|str|int|float|bool|repr|print|any|all|isinstance|String|Number|Boolean|parseInt|parseFloat|JSON\.stringify|json\.dumps|console\.\w+|Math\.\w+|Array\.isArray)$/,
    READS =
      /^(get|keys|values|items|entries|has|includes|indexOf|index|count|startswith|endswith|startsWith|endsWith|lower|upper|strip|split|join|slice|toFixed|toString|toLowerCase|toUpperCase|trim|format|hexdigest|digest|length|test|exec|match|matchAll|search|findall|finditer|fullmatch|sub|subn)$/;
  /** These give back a number, a yes or no, or a piece of text, which can't be changed in place. */
  const PLAIN =
    /^(has|includes|indexOf|index|count|startswith|endswith|startsWith|endsWith|lower|upper|strip|join|toFixed|toString|toLowerCase|toUpperCase|trim|hexdigest|digest|test)$/;
  /** Sorting right after making the list belongs to making it. */
  const finished = (n: Node, loop: Loop): Node => {
    const dot = n.parent,
      c = dot?.parent;
    return dot?.type === 'member_expression' &&
      c?.type === CALL &&
      c.childForFieldName('function')?.id === dot.id &&
      /\.(sort|toSorted|reverse)$/.test(fn(c)) &&
      still(c, loop)
      ? c
      : n;
  };
  /**
   * Is this value only looked at? When a value is made once instead of every time round, a change made in one round would still be there in the next.
   * So if it's changed, handed to other code, stored or given back, there is no fix.
   */
  const lookedAt = (from: Node, within: Node, deep = 0): boolean => {
    let n = from,
      p = n.parent;
    // Climb out of data["a"].b.get("c") to the whole of it.
    for (; p; p = n.parent) {
      if (
        /^(attribute|subscript|member_expression|subscript_expression)$/.test(p.type) &&
        p.namedChildren[0]?.id === n.id
      )
        n = p;
      else if (p.type === CALL && p.childForFieldName('function')?.id === n.id) {
        const last = /(\w+)$/.exec(n.text)?.[1] ?? '';
        if (PLAIN.test(last)) return true;
        if (!READS.test(last)) return false;
        n = p;
      } else if (/^(parenthesized_expression|await_expression|non_null_expression|as_expression)$/.test(p.type)) n = p;
      else break;
    }
    if (!p) return false;
    if (
      /^(comparison_operator|binary_operator|binary_expression|unary_operator|unary_expression|not_operator|boolean_operator|interpolation|template_substitution|if_statement|elif_clause|while_statement|format_expression|expression_statement|augmented_assignment|augmented_assignment_expression)$/.test(
        p.type,
      )
    )
      return true;
    if (p.type === 'subscript' || p.type === 'subscript_expression') return true; // used as the place to look, in other[value]
    if (/^(arguments|argument_list)$/.test(p.type)) return !!p.parent && LOOKS.test(fn(p.parent));
    // It gets another name, or is gone through one by one. Then those names must only be looked at too.
    const given =
      p.type === 'assignment' || p.type === 'variable_declarator'
        ? right(p)?.id === n.id
          ? left(p)
          : null
        : FOR.has(p.type) && p.childForFieldName('right')?.id === n.id
          ? p.childForFieldName('left')
          : null;
    if (!given || deep > 3 || /attribute|subscript|member/.test(given.type)) return false;
    return [...names(given)].every((x) => onlyRead(x, within, given, deep + 1));
  };
  const onlyRead = (name: string, within: Node, made: Node, deep = 0) => {
    let ok = true;
    all(within, (x) => {
      if (!ok || x.type !== 'identifier' || x.text !== name) return;
      if (x.startIndex >= made.startIndex && x.endIndex <= made.endIndex) return;
      const p = x.parent;
      if (p?.type === 'attribute' && p.childForFieldName('attribute')?.id === x.id) return;
      if (p?.type === 'keyword_argument' && p.childForFieldName('name')?.id === x.id) return;
      if (!lookedAt(x, within, deep)) ok = false;
    });
    return ok;
  };
  /** Does the loop pause? Then other code runs in between, and what we ask for can be different the next time. */
  const pauses = (l: Loop) => {
    let yes = false;
    all(l.node, (x) => {
      if (/^(await|await_expression|yield|yield_expression)$/.test(x.type) || (x.type === CALL && SLEEP.test(fn(x))))
        yes = true;
    });
    return yes;
  };
  /** Does it ask code we can't see, as in keys(watcher.getWatched())? That may answer something else every time. */
  const asksOther = (n: Node) => {
    let yes = false;
    for (const q of args(n))
      all(q, (x) => {
        if (x.type === CALL && !LOOKS.test(fn(x)) && !READS.test(/(\w+)$/.exec(fn(x))?.[1] ?? '')) yes = true;
      });
    return yes;
  };
  const inside = (n: Node, of: Node) => n.startIndex >= of.startIndex && n.endIndex <= of.endIndex;
  /** A broken piece inside `try` is caught there. Outside of it, the same mistake would stop the program. */
  const caught = (n: Node, until: Node | null) => {
    for (let p = n.parent; p && p.id !== until?.id; p = p.parent) {
      if (p.type === 'try_statement' || (p.type === 'with_statement' && /suppress|raises/.test(p.text.slice(0, 200))))
        return true;
      if (!until && FN.has(p.type)) return false;
    }
    return false;
  };
  /** Does it stand in an `if`, so it doesn't happen on every trip? */
  const only = (n: Node, loop: Node) => {
    for (let p = n.parent; p && p.id !== loop.id; p = p.parent)
      if (
        /^(if_statement|elif_clause|else_clause|conditional_expression|ternary_expression|boolean_operator|switch_case|case_clause)$/.test(
          p.type,
        )
      )
        return true;
    return false;
  };
  /** `if raw:` before `json.loads(raw)` protects it. Moved above the loop, nothing would. */
  const protectedBy = (n: Node, loop: Node) => {
    const mine = new Set(args(n).flatMap((x) => [...names(x)]));
    let yes = false;
    all(loop, (x) => {
      if (yes || (x.startIndex >= n.startIndex && !inside(n, x) && x.type !== 'if_clause')) return;
      const c =
        x.type === 'conditional_expression'
          ? (kids(x)[1] ?? null)
          : /^(if_statement|elif_clause|while_statement|ternary_expression|switch_statement)$/.test(x.type)
            ? (x.childForFieldName('condition') ?? x.childForFieldName('value'))
            : x.type === 'boolean_operator' ||
                (x.type === 'binary_expression' && /&&|\|\||\?\?/.test(x.childForFieldName('operator')?.text ?? ''))
              ? x.childForFieldName('left')
              : /^(if_clause|assert_statement|match_statement)$/.test(x.type)
                ? x
                : null;
      if (c && x.id !== loop.id && some(names(c), mine)) yes = true;
    });
    return yes;
  };
  /** The line a new line can go in front of. In `return rows.map((r) => {` over three lines, that's the first of them. */
  const above = (loop: Node, mine: Set<string>): number | null => {
    let s = loop;
    while (s.parent && !/^(block|module|statement_block|program)$/.test(s.parent.type)) {
      s = s.parent;
      if (
        !/^(call_expression|member_expression|arguments|variable_declarator|lexical_declaration|variable_declaration|return_statement|expression_statement|assignment_expression|await_expression|labeled_statement|parenthesized_expression|spread_element)$/.test(
          s.type,
        )
      )
        return null;
    }
    // `const raw = "[1]", out = rows.map(…raw…)`: above this line there is no raw yet.
    let later = false;
    if (s.id !== loop.id)
      all(s, (x) => {
        if (ASSIGN.has(x.type) && !inside(x, loop) && some(names(left(x)), mine)) later = true;
      });
    return !later && s.parent && lines[row(s)]!.slice(0, s.startPosition.column).trim() === '' ? row(s) : null;
  };
  /** `max([])` is an error. If the loop goes through that same list, an empty one never got that far before. */
  const evenEmpty = (n: Node, l: Loop): string | null => {
    if (!py || !/^(max|min)$/.test(fn(n))) return n.text;
    const a = args(n),
      x = a[0];
    if (a.some((q) => q.type === 'keyword_argument' && /^default\b/.test(q.text))) return n.text;
    if (!x || !/^(identifier|attribute)$/.test(x.type) || !l.over) return null;
    const over = l.over.text.replace(/\s+/g, '');
    return [
      x.text,
      ...['enumerate', 'reversed', 'sorted', 'list'].map((f) => `${f}(${x.text})`),
      `range(len(${x.text}))`,
    ].includes(over)
      ? n.text.replace(/,?\s*\)$/, ', default=0)')
      : null;
  };
  /** Moves work that never changes to the line above the loop. */
  const hoist = (made: Node, loop: Loop, name: string, move: Set<string>): Fix | null => {
    const n = finished(made, loop),
      s = spot(n, loop.node),
      a = row(s),
      b = s.endPosition.row,
      L = above(loop.node, names(n)),
      once = evenEmpty(n, loop);
    if (L === null || once === null || caught(n, loop.node) || protectedBy(n, loop.node)) return null;
    const p = pad(L),
      whole = s.type === 'expression_statement' ? s.namedChildren[0] : s,
      decl =
        whole &&
        (whole.type === 'assignment'
          ? whole
          : whole.type === 'lexical_declaration' || whole.type === 'variable_declaration'
            ? kids(whole)[0]
            : null);
    if (a !== b) return null;
    // An open file is used up after one round, and a pattern with g or y remembers where it stopped.
    if (/\bopen\s*\(/.test(n.text) || asksOther(n)) return null;
    // Patterns themselves never change.
    const frozen = n.type === 'new_expression' || /^(re|regex)\.compile$/.test(fn(n));
    if (n.type === 'new_expression' && args(n)[1] && !/^['"][imsu]*['"]$/.test(args(n)[1]!.text)) return null;
    const careful = 'The work now happens once, even if the loop never needs it. If it can fail, it can fail then too.';
    if (decl && right(decl)?.id === n.id && left(decl)?.type === 'identifier') {
      const v = left(decl)!.text;
      let times = 0;
      all(loop.node, (x) => {
        if (ASSIGN.has(x.type) && left(x)?.text === v) times++;
      });
      if (times !== 1 || a === row(loop.node) || (!frozen && !onlyRead(v, loop.node, left(decl)!))) return null;
      // Something else on that line would go away with it.
      if (![s.text, `${s.text};`].includes(lines[a]!.trim())) return null;
      // Only `const` and `let` end with their own block. Anything else has to stand right in the loop, not in an if.
      if (whole!.type !== 'lexical_declaration' && s.parent?.id !== loop.node.childForFieldName('body')?.id)
        return null;
      // The same name outside the loop would now be the same thing.
      let home = loop.node,
        taken = false;
      while (home.parent && (home.id === loop.node.id || !FN.has(home.type))) home = home.parent;
      all(home, (x) => {
        if (/identifier/.test(x.type) && x.text === v && !/^property_/.test(x.type) && !inside(x, loop.node))
          taken = true;
      });
      if (taken) return null;
      return {
        edits: [
          { line: L + 1, remove: 0, add: [p + s.text.replace(n.text, () => once)] },
          { line: a + 1, remove: 1, add: [] },
        ],
        changed: 'It’s worked out once, before the loop.',
        careful,
      };
    }
    if (n.startPosition.row !== n.endPosition.row || everyName().has(name) || move.has(name)) return null;
    if (!frozen && !lookedAt(n, loop.node)) return null;
    const line = lines[a]!,
      i = n.startPosition.column,
      j = n.endPosition.column,
      c = [...line].length === line.length ? line.slice(0, i) + name + line.slice(j) : null;
    if (!c || a === row(loop.node)) return null;
    return {
      edits: [
        { line: L + 1, remove: 0, add: [`${p}${py ? '' : 'const '}${name} = ${once}${py ? '' : ';'}`] },
        { line: a + 1, remove: 1, add: [c] },
      ],
      changed: 'It’s worked out once, before the loop.',
      careful,
    };
  };
  const swap = (n: Node, to: string, changed: string, careful: string): Fix | null => {
    const r = row(n),
      l = lines[r]!;
    return {
      edits: [
        { line: r + 1, remove: 1, add: [l.slice(0, n.startPosition.column) + to + l.slice(n.endPosition.column)] },
      ],
      changed,
      careful,
    };
  };
  /** `DEBUG` alone was brought in by name, so `INFO` alone may not be there. And another object's DEBUG may have no INFO beside it. */
  const level = (d: Node, changed: string, careful: string) => {
    const has = (re: RegExp) => kids(root).some((x) => /^import/.test(x.type) && re.test(x.text));
    const to =
      d.type === 'attribute'
        ? /log/i.test(d.childForFieldName('object')?.text ?? '')
          ? d.text.replace(/DEBUG$/, 'INFO')
          : null
        : has(/\bINFO\b|import\s*\*/)
          ? 'INFO'
          : has(/^import\s+([\w.]+\s*,\s*)*logging\s*(,|$)/)
            ? 'logging.INFO'
            : null;
    return to ? swap(d, to, changed, careful) : null;
  };
  const guarded = (n: Node) => {
    for (let p = n.parent; p; p = p.parent) {
      if (/^(if_statement|conditional_expression|ternary_expression|elif_clause)$/.test(p.type)) return true;
      if (FN.has(p.type) && /(verbose|debug)/i.test(p.childForFieldName('name')?.text ?? '')) return true;
    }
    return false;
  };
  const SLEEP = /(^|\.)(sleep|delay|wait|setTimeout)$/i,
    NET_PY =
      /^(requests|httpx|session|client|http|self\.(session|client|http)|urllib\.request|aiohttp)\.(get|post|put|patch|delete|request|urlopen|head)$/,
    NET_JS =
      /^(fetch|axios|got|ky|(axios\w*|got|ky|http|https|client|api|API|\w+Api|api(Client|Instance|Service))\.(get|post|put|patch|delete|request))$/;
  const DB = py
    ? /(^|\.)_{0,2}(cursor|cur|db|conn|connection|session|c|database|engine)\.(execute|query|find_one|scalars?|fetchrow|fetch_one)$|(?<!^self)\.objects(\.(select_for_update|select_related|prefetch_related|only|defer)\([^()]*\))*\.(get|filter)$/
    : /(^|\.)(db|pool|client|conn|connection|knex|prisma(\.\w+)?|\w*Model|[A-Z]\w+)\.(query|execute|findOne|findById|findUnique|findFirst|get|raw)$/;

  const MORE =
      /(^|\.)prisma\.\w+\.(findMany|findUnique|findFirst|findFirstOrThrow|findUniqueOrThrow|count|aggregate|create|update|upsert|delete)$/,
    /** `Pupil.find()` can be a list as well. With `await` in front it's a database. */
    MODEL = /^[A-Z]\w*[a-z]\w*\.(find|create|updateOne|deleteOne|countDocuments|findByIdAndUpdate|findOneAndUpdate)$/;
  /** `session` can be SQLAlchemy's, and Django and Flask have a pretend `client` for tests. Neither goes out to the web. */
  const stays = (f: string, n: Node) =>
    /(^|\.)session\./.test(f)
      ? !/^f?["']https?:/.test(args(n)[0]?.text ?? '') &&
        !/\b(requests|httpx|aiohttp|cloudscraper|curl_cffi)\b/.test(text)
      : /(^|\.)client\./.test(f) && /django\.test|TestClient|test_client/.test(text);
  /** `PDFDocument.create()` comes from a package. The tables of a project are written in the project. */
  const packaged = (f: string) => {
    const name = /^([A-Z]\w*)\./.exec(f)?.[1];
    return (
      !py &&
      !!name &&
      new RegExp(
        `\\bimport\\s[^;'"]*\\b${name}\\b[^;'"]*\\sfrom\\s*['"][a-z][\\w.-]*['"]|\\b${name}\\b[^;=]*=\\s*require\\(['"][a-z][\\w.-]*['"]\\)`,
      ).test(text)
    );
  };
  /** `if (!claimed.count) continue`, or `if (!claimed) continue` after asking for more than an id: takes a job before somebody else does. That has to go one at a time. */
  const claims = (l: Node) =>
    (py
      ? /\bif not [^\n]*\.update\([^\n]*:\s*\n\s*continue\b/
      : /\b(\w+)\s*=\s*await\s[^;]*?\.(updateMany\([\s\S]*?\bif\s*\(\s*(!\s*\1\.count|\1\.count\s*===?\s*0)\b|findOneAndUpdate\(\s*\{[^{}]*,[^{}]*\w[^{}]*\}[\s\S]*?\bif\s*\(\s*!\s*\1\s*\)\s*\{?\s*continue\b)/
    ).test(l.text);
  /** `lock_payment`, `repo.lock` and `takeLock`, but not `clock` or `unblock`. */
  const LOCKS = /(^|[._])lock(_\w+|[A-Z]\w*)?$|[a-z]Lock$/;
  /** Changes to the tables themselves run one after the other. And whoever sends a message notes at once that it's gone, or it could go twice. */
  const inTurn = (n: Node, l: Loop) => {
    const said = args(n)[0]?.text ?? '';
    return (
      /\b(from|into)\s+["'`]?\w*migrations?\b/i.test(l.node.text) ||
      (/^[`'"]\s*update\s/i.test(said) &&
        /\bawait\s+(\w+\.)*(send|enqueue|publish|dispatch)\w*\(/i.test(
          l.node.text.slice(0, Math.max(0, n.startIndex - l.node.startIndex)),
        ))
    );
  };
  const django = py && /^\s*(from|import) django\b|\.objects\./m.test(text);
  /** `Row.objects.create(…)` whose answer nobody uses, or `row.save()` on the thing the loop goes through. Those can be handed over together. */
  const savesOne = (n: Node, f: string, l: Loop) =>
    n.parent?.type === 'expression_statement' &&
    (/^[A-Z]\w*\.objects\.create$/.test(f) || (/^\w+\.save$/.test(f) && l.vars.has(f.split('.')[0]!)));
  /** `query('SELECT …')`, whatever the thing before it is called: the words of the question say what it is. */
  const sql = (n: Node) => /^[`'"]\s*(select|insert|update|delete|with)\s/i.test(args(n)[0]?.text ?? '');
  const asksData = (n: Node, f: string) => {
    if (packaged(f)) return false;
    if (DB.test(f)) return true;
    if (!py && n.parent?.type === 'await_expression') {
      if (/^(\w+\.)?(query|execute)$/.test(f) && sql(n)) return true;
      if (/(^|\.)\w*(Repo|Repository)\.(find|get|count|create|save|insert|update|delete|upsert)\w*$/.test(f))
        return true;
      // Drizzle: `db.update(rows).set(…).where(…)`
      if (
        /\bdrizzle-orm\b/.test(text) &&
        /^(tx|trx|db|(this|self)\.\w+)\.(select|insert|update|delete)\([^]*\)\.(from|values|where|limit|returning)$/.test(
          f,
        )
      )
        return true;
    }
    // Inside `prisma.$transaction(async (tx) => …)` every question is still one of its own.
    if (
      !py &&
      /^(tx|trx)\.\w+\.\w+$/.test(f) &&
      /\$transaction\b/.test(text) &&
      MORE.test(`prisma${f.slice(f.indexOf('.'))}`)
    )
      return n.parent?.type === 'await_expression';
    // SQLAlchemy: `session.get(User, id)`. A web address doesn't look like a name with a capital.
    if (py && /(^|\.)session\.get$/.test(f) && stays(f, n) && /^[A-Z]\w*$/.test(args(n)[0]?.text ?? '')) return true;
    // Flask's `Post.query.filter_by(...).all()`, a Firestore `.document(id).get()`, and Supabase's `.table("posts")….execute()`.
    if (py)
      return (
        (/^[A-Z]\w*\.query\.(filter|filter_by|get|get_or_404)(\(.*\)\.(all|first|one|one_or_none|count|scalar|first_or_404))?$/.test(
          f,
        ) &&
          !(n.parent?.type === 'attribute')) ||
        /\.document\(.*\)\.get$/.test(f) ||
        /^\w+\.(table|from_)\(.*\)\.execute$/.test(f)
      );
    if (n.parent?.type === 'await_expression') {
      if (/^(getDoc|getDocs|setDoc|addDoc|updateDoc|deleteDoc|getCountFromServer)$/.test(f))
        return /firebase/.test(text);
      if (/^supabase\w*\.from\(/i.test(f) || (/^\w*client\.from\(\s*['"`]/i.test(f) && /supabase/i.test(text)))
        return true;
      if (/\.doc\(.*\)\.(get|set|update|delete)$/.test(f)) return true;
    }
    // `prisma.$transaction(rows.map(...))` hands them over together.
    if (MORE.test(f)) {
      for (let p = n.parent; p; p = p.parent) if (p.type === CALL && /\$transaction$/.test(fn(p))) return false;
      return true;
    }
    // `await User.find(…).select('name').lean()`
    let whole: Node = n;
    while (whole.parent?.type === 'member_expression' && whole.parent.parent?.type === CALL)
      whole = whole.parent.parent;
    return MODEL.test(f) && whole.parent?.type === 'await_expression';
  };
  const visit = (n: Node, loops: Loop[]) => {
    const loop = loopOf(n);
    if (FN.has(n.type)) {
      const cb = n.parent?.parent,
        over =
          cb?.type === CALL && /\.(forEach|map|filter|flatMap|some|every|find)$/.test(fn(cb))
            ? (cb.childForFieldName('function')?.childForFieldName('object') ?? null)
            : null;
      twice(n);
      const inner = over
        ? [
            ...loops,
            {
              node: n,
              vars: names(n.childForFieldName('parameters') ?? n.childForFieldName('parameter')),
              kind: 'for' as const,
              few: count(over),
              over,
            },
          ]
        : [];
      for (const c of kids(n)) visit(c, inner);
      return;
    }
    const L = loops.at(-1),
      many = loops.filter((l) => l.few === null || l.few > 20),
      M = many.at(-1);
    if (loop) {
      if (loop.kind === 'while') poll(loop);
      // Looking for a letter among the 26 of the alphabet doesn't grow with anything, so four times the work never comes.
      if (M && !LISTED.has(n.type) && loop.kind === 'for' && [M, loop].every((l) => l.few === null || l.few > 100))
        pair(M, loop);
    }
    if (n.type === CALL || n.type === 'new_expression') call(n, L, M, loops);
    if (!py && n.type === 'augmented_assignment_expression' && L && L === M && /\.innerHTML$/.test(left(n)?.text ?? ''))
      grows(n, L);
    // `df = pd.concat([df, row])` and `a = np.append(a, x)` copy everything that's there already.
    if (py && n.type === 'assignment' && L && M && left(n)?.type === 'identifier' && right(n)?.type === CALL) {
      const r = right(n)!,
        to = left(n)!.text,
        first = args(r)[0],
        old = /^(pd|pandas|np|numpy)\.concat(enate)?$/.test(fn(r))
          ? first?.type === 'list' && kids(first).some((x) => x.text === to)
          : /^(np|numpy)\.append$/.test(fn(r))
            ? first?.text === to
            : fn(r) === `${to}.append` && /\bpandas\b/.test(text);
      // Started over on every trip? Then it never grows large.
      let again = L.vars.has(to);
      all(L.node, (x) => {
        if (x.type === 'assignment' && left(x)?.text === to && !names(right(x)).has(to)) again = true;
      });
      if (old && !again && !once(n, L))
        out.push({ rule: 'uncached-recompute', node: n, sure: 'medium', fix: null, own: TABLE_WORDS });
    }
    if (
      (n.type === 'augmented_assignment' || n.type === 'assignment') &&
      py &&
      loops.length &&
      loops.every((l) => l.few === null || l.few > 100)
    )
      concat(n, loops.at(-1)!);
    if (n.type === 'import_statement' || n.type === 'import_from_statement' || n.type === 'variable_declarator')
      heavy(n);
    if (!py && (n.type === 'pair' || n.type === 'assignment_expression')) {
      const k = n.childForFieldName('key')?.text ?? n.childForFieldName('left')?.text ?? '',
        v = right(n);
      if (
        /(^|\.)level$/.test(k.replace(/['"]/g, '')) &&
        v &&
        /^['"](debug|trace|silly)['"]$/.test(v.text) &&
        !guarded(n)
      )
        out.push({
          rule: 'verbose-logging',
          node: n,
          sure: 'medium',
          fix: swap(
            v,
            v.text.replace(/debug|trace|silly/, 'info'),
            'Everyday messages stay. Debug ones stop.',
            'If you read the debug messages somewhere, turn them on there instead.',
          ),
        });
    }
    for (const c of kids(n)) {
      const body =
        loop &&
        (n.childForFieldName('right')?.id === c.id ||
          n.childForFieldName('initializer')?.id === c.id ||
          // What it goes through is worked out once.
          (LISTED.has(n.type) && c.type === 'for_in_clause' && c.id === kids(n)[1]?.id));
      visit(c, loop && !body ? [...loops, loop] : loops);
    }
  };
  /** `while (queue.shift()) {}` has an empty body too, but each question takes the next piece. That's work, not waiting. */
  const takes = (c: Node) => {
    let yes = false;
    all(c, (x) => {
      if (x.type === 'update_expression' || x.type === 'named_expression' || ASSIGN.has(x.type)) yes = true;
      if (x.type !== CALL) return;
      const last = /(\w+)\]?$/.exec(fn(x))?.[1] ?? '';
      // merge(items, rules) does something. exists(path) only asks.
      if (
        args(x).length &&
        !/^(is|has|can|should|check|poll|test|includes|get|access|stat)|ready|done|exist|finish/i.test(last)
      )
        yes = true;
      if (
        /(^|_)(read(?!y)|recv|receive|next|pop|shift|acquire|take|drain|flush|process|consume|advance|step|exec|write|eat|skip|feed|call$|apply$)|(Next|Pop|Shift|Read|SHIFT)$|^[A-Z_]*(FLUSH|PROCESS|READ(?!Y)|WRITE)/.test(
          last,
        )
      )
        yes = true;
    });
    return yes;
  };
  /**
   * Ten times longer, but never more than a second. That's a tenth of the work, and a program that looks fifty times a second does so for a
   * reason: a whole second would make a terminal or a button feel broken.
   */
  const calmer = (n: Node, secs: number, more = '') => {
    const to = Math.min(1, Math.max(0.05, Number((secs * 10).toPrecision(2)))),
      late = to === 1 ? 'a second' : `${Math.round(to * 1000)} milliseconds`;
    return swap(
      n,
      String(py ? to : to * 1000),
      to === 1
        ? 'It looks once a second instead of many times.'
        : `It looks ${Math.round(1 / to)} times a second at most.`,
      `It can notice a change up to ${late} later than before.${more}`,
    );
  };
  /**
   * `data = recv(4096); queue(data)`, or the mouse sent on to another window. The pause sets how much gets through, so ten times longer means
   * ten times less. Somebody has to look at that by hand.
   */
  const passesOn = (body: Node) => {
    let yes = false;
    const seek = (n: Node) => {
      if (
        n.type === CALL &&
        /(^|_)(recv|receive|send|emit|publish|put|queue|enqueue)(_|$|[A-Z])/.test(/(\w+)$/.exec(fn(n))?.[1] ?? '')
      )
        yes = true;
      for (const c of kids(n)) if (!FN.has(c.type)) seek(c);
    };
    seek(body);
    return yes;
  };
  /** `if (--tries === 0) throw` gives up by itself. That's a few careful tries, not waiting for ever. */
  const givesUp = (l: Loop, body: Node) => {
    const counts = new Set<string>();
    let yes = false;
    all(body, (x) => {
      if (
        x.type === 'update_expression' ||
        x.type === 'augmented_assignment' ||
        x.type === 'augmented_assignment_expression'
      )
        for (const n of names(x)) counts.add(n);
    });
    if (!counts.size) return false;
    if (some(names(l.node.childForFieldName('condition')), counts)) return true;
    all(body, (x) => {
      if (x.type !== 'if_statement' || !some(names(x.childForFieldName('condition')), counts)) return;
      const then = x.childForFieldName('consequence');
      if (then) all(then, (y) => void (yes ||= /^(throw|raise|return|break)_statement$/.test(y.type)));
    });
    return yes;
  };
  const CLOCK = /\b(Date\.now|performance\.now|time\.time|(time\.)?monotonic|(time\.)?perf_counter)\(/;
  /** Pausing after it has done something, such as a pressed key, isn't the pause between two questions. */
  const afterWork = (n: Node, body: Node) => {
    for (let c: Node | null = n; c && c.id !== body.id; c = c.parent)
      if (
        /^(block|statement_block)$/.test(c.type) &&
        c.parent?.type === 'if_statement' &&
        kids(c).some(
          (s) => s.type === 'expression_statement' && kids(s)[0]?.type === CALL && !SLEEP.test(fn(kids(s)[0]!)),
        )
      )
        return true;
    return false;
  };
  /** A game without a clock draws thousands of times a second, and a pin or button is asked just as often. Neither ever waits by itself. */
  const untamed = (l: Node) => {
    const t = l.text;
    if (/\.tick(_busy_loop)?\(|sleep|\bwait|delay|vsync|pause\(|\.join\(|input\(\)|await|\.get\(block/i.test(t))
      return false;
    if (/\bpygame\.event\.get\(/.test(t)) return !/\.tick(_busy_loop)?\(|vsync|time\.(wait|delay|sleep)/.test(text);
    return (
      /\b(GPIO\.input\(|\w+\.is_pressed\b)/.test(t) &&
      !/sleep|\bwait|delay/i.test(text) &&
      !/\brequests?\.|\bcap\.read|serial|recv/i.test(t)
    );
  };
  /** `sleep(0.25); lag = now() - before - 0.25`: whoever changes only one of the two breaks the sum. */
  const sameNumber = (n: Node, l: Node) => {
    let times = 0;
    all(l, (x) => void (x.type === n.type && x.text === n.text && times++));
    return times > 1;
  };
  const poll = (l: Loop) => {
    const c = l.node.childForFieldName('condition'),
      body = l.node.childForFieldName('body');
    if (!body) return;
    const inside = kids(body).filter((x) => x.type !== 'pass_statement' && x.type !== 'empty_statement');
    if (py && untamed(l.node)) {
      out.push({
        rule: 'busy-polling',
        node: l.node,
        sure: 'high',
        own: /\bpygame\b/.test(l.node.text) ? GAME : PIN,
      });
      return;
    }
    if (!inside.length && c && takes(c)) return;
    if (!inside.length && c && !/^\(?(true|True|1)\)?$/.test(c.text)) {
      out.push({ rule: 'busy-polling', node: l.node, sure: 'high' });
      return;
    }
    if (inside.length === 1 && /^(continue_statement)$/.test(inside[0]!.type)) {
      out.push({ rule: 'busy-polling', node: l.node, sure: 'high' });
      return;
    }
    // `while True: sleep; try: return ask() except: if tries < 5` tries again after a mistake, and leaves with the answer.
    if (/\b\w*(retr(y|ies)|attempts?|tries)\w*\s*[<>]/i.test(l.node.text) && /\breturn\b/.test(l.node.text)) return;
    // A loop that draws, prints or moves something is doing its job, and the pause sets its speed. Only a loop that just asks is waste.
    const asks = inside.every((s) => {
      const e = s.type === 'expression_statement' ? s.namedChildren[0] : s;
      if (!e) return true;
      if (e.type === 'update_expression' || ASSIGN.has(e.type) || /^(lexical|variable)_declaration$/.test(e.type))
        return true;
      const c = /^(await|await_expression)$/.test(e.type) ? e.namedChildren[0]! : e;
      if (c.type === CALL) return SLEEP.test(fn(c)) || /\.(refresh|reload|poll)$/.test(fn(c));
      if (c.type === 'new_expression') return /setTimeout/.test(c.text);
      return /^(if_statement|break_statement|continue_statement|return_statement|try_statement)$/.test(e.type);
    });
    if (!asks || givesUp(l, body)) return;
    // `while Date.now() < deadline`, with a pause in it, stops by itself after a few seconds.
    if (c && (CLOCK.test(c.text) || /\.(time|mono)\(\)\s*<|<=?\s*\w*(deadline|until)\b/i.test(c.text))) return;
    // The same, said inside: `if now() > deadline: raise`.
    let ends = false;
    // Or outside: `setTimeout(() => process.exit(1), 25000)` ends the whole program, and the loop with it.
    for (let p = l.node.parent; p && !ends; p = p.parent)
      ends = FN.has(p.type) && /\bsetTimeout\(\s*(\(\)\s*=>|function\s*\(\))\s*\{?\s*process\.exit\(/.test(p.text);
    all(body, (x) => {
      if (x.type !== 'if_statement' || ends) return;
      const q = x.childForFieldName('condition')?.text ?? '',
        then = x.childForFieldName('consequence');
      if (
        !then ||
        !/[<>]/.test(q) ||
        !(CLOCK.test(q) || /deadline|time_?out|\buntil\b|waited|elapsed|\bmono(tonic)?\b/i.test(q))
      )
        return;
      all(then, (y) => {
        // Or the other way round: `if now() < deadline: sleep, continue`, and leave otherwise.
        if (/^(break|return|raise|throw|continue)_statement$/.test(y.type)) ends = true;
      });
    });
    const move = moving(l),
      // One thing from a list each time round: the pause sets how fast the list gets shorter, so five times longer isn't the same.
      queue = /\.(pop|popleft|shift|get_nowait)\(\s*0?\s*\)/.test(body.text);
    let hit: Raw | null = null;
    const seek = (n: Node, first = false) => {
      if (!first && (WHILE.has(n.type) || FOR.has(n.type))) return;
      if (n.type === CALL && !hit) {
        const f = fn(n),
          a = args(n);
        // `except Busy: other.wait(0.5)` wakes up as soon as the other one is done.
        if (py && /\.wait$/.test(f) && afterMistake(n, l)) return;
        if (SLEEP.test(f)) {
          const arg = /setTimeout$/.test(f) ? a[1] : a[0],
            v = value(arg),
            s = num(v) / (py ? 1 : 1000);
          // Looking some twenty times a second for a few seconds costs next to nothing.
          if (ends && s >= 0.04) return;
          // `sleep(0)` lets others go first and waits for nothing.
          if (s === 0 && /\bawait\b/.test(body.text.replace(n.parent?.text ?? n.text, ''))) return;
          if (arg && s < 1 && !(arg.type === 'identifier' && (move.has(arg.text) || assigned.get(arg.text)! > 1)))
            hit = {
              rule: 'busy-polling',
              node: n,
              sure: 'high',
              fix:
                arg.type === 'identifier' || queue || afterWork(n, body) || sameNumber(arg, l.node) || passesOn(body)
                  ? null
                  : calmer(arg, s, ' Waiting for a signal would be better still.'),
            };
        }
      }
      for (const c of kids(n)) seek(c);
    };
    seek(body, true);
    if (hit) out.push(hit);
  };
  /** Walking up a chain, for (n = first; n; n = n.parent), isn't a second list. */
  const chain = (l: Loop) => {
    const step = l.node.childForFieldName('increment');
    return step
      ? step.type === 'assignment_expression'
      : l.node.type === 'for_statement' && !!l.node.childForFieldName('condition');
  };
  const within = (n: Node) => {
    for (let p = n.parent; p; p = p.parent)
      if (FN.has(p.type))
        return (
          p.childForFieldName('name')?.text ??
          (p.parent?.type === 'variable_declarator' ? p.parent.childForFieldName('name')?.text : '') ??
          ''
        );
    return '';
  };
  /** `for j in range(i + 1, len(a)): if a[i] == a[j]`: looking for doubles, half of the pairs. A set finds them in one walk. */
  const doubles = (o: Loop, i: Loop) => {
    if (!py) return false;
    const m = /^range\((\w+)\s*\+\s*1,\s*len\((\w+)\)\)$/.exec(i.over?.text ?? ''),
      j = [...i.vars][0];
    if (!m || !o.vars.has(m[1]!) || !j || !new RegExp(`^range\\(len\\(${m[2]}\\)( - 1)?\\)$`).test(o.over?.text ?? ''))
      return false;
    const x = `${m[2]}[${m[1]}]`,
      y = `${m[2]}[${j}]`;
    let yes = false;
    all(i.node, (n) => {
      if (n.type === 'comparison_operator' && [`${x} == ${y}`, `${y} == ${x}`].includes(n.text)) yes = true;
    });
    return yes;
  };
  const pair = (o: Loop, i: Loop) => {
    // How far two words are apart can only be found by comparing every letter with every letter.
    if (chain(i) || /distance|levenshtein|similar|\blcs\b/i.test(within(i.node))) return;
    if (o.node.id === i.node.id || o.kind !== 'for') return;
    if (some(names(i.over), o.vars)) {
      if (doubles(o, i)) out.push({ rule: 'nested-loop', node: i.node, sure: 'medium' });
      return;
    }
    const derived = moving({ ...o, vars: new Set(o.vars) });
    for (const x of names(i.over)) if (derived.has(x) && !i.vars.has(x)) return;
    // One thing from each list has to meet: a == b, or a + b == 10. Looking at grid[row][col] is only a walk over a grid.
    const outer = new Set([...o.vars].filter((x) => !i.vars.has(x))),
      split = (n: Node, deep = 0): boolean => {
        const k = kids(n);
        if (k.length !== 2 || deep > 3) return false;
        const [a, b] = k.map((x) => names(x)) as [Set<string>, Set<string>],
          only = (s: Set<string>, has: Set<string>, not: Set<string>) => some(s, has) && !some(s, not);
        return (
          (only(a, outer, i.vars) && only(b, i.vars, outer)) ||
          (only(b, outer, i.vars) && only(a, i.vars, outer)) ||
          k.some((x) => /^binary_(operator|expression)$/.test(x.type) && split(x, deep + 1))
        );
      };
    // `if (a === b) continue` only leaves out the thing itself.
    const itself = (n: Node) => {
      let p = n.parent;
      // `if b == a or seen(b): continue` is the same.
      while (
        p?.type === 'parenthesized_expression' ||
        (p &&
          /^(boolean_operator|binary_expression)$/.test(p.type) &&
          /^(or|\|\|)$/.test(p.childForFieldName('operator')?.text ?? ''))
      )
        p = p!.parent;
      const then = p?.type === 'if_statement' ? p.childForFieldName('consequence') : null,
        first = then && (/^(block|statement_block)$/.test(then.type) ? kids(then)[0] : then);
      return kids(n).every((x) => x.type === 'identifier') && /^(continue|break)_statement$/.test(first?.type ?? '');
    };
    // How alike two words are is worked out in a table with a place for every pair of letters.
    const inTable = (n: Node) => {
      for (let p = n.parent; p && p.id !== i.node.id; p = p.parent)
        if (/^(assignment|assignment_expression)$/.test(p.type)) {
          const to = p.childForFieldName('left');
          if (to && /^subscript(_expression)?$/.test(to.type) && some(names(to), i.vars)) return true;
        }
      return false;
    };
    // `while a[i - k] == b[j - k]` inside both compares what's around a pair, and needs every pair.
    const home = (n: Node) => {
      let p = n.parent;
      while (p && !WHILE.has(p.type) && !FOR.has(p.type) && !LISTED.has(p.type) && p.id !== i.node.id) p = p.parent;
      return p?.id;
    };
    let eq = false;
    all(i.node, (n) => {
      if (
        /^(comparison_operator|binary_expression)$/.test(n.type) &&
        n.children.some((x) => x && /^={2,3}$/.test(x.type)) &&
        split(n) &&
        !itself(n) &&
        home(n) === i.node.id &&
        !inTable(n)
      )
        eq = true;
    });
    // A picture or a table with a place for every pair, cell[i, j], has to visit them all.
    if (o.over && o.over.text === i.over?.text) {
      let cell = false;
      all(i.node, (x) => {
        if (!/^subscript(_expression)?$/.test(x.type)) return;
        const at = new Set(
          kids(x)
            .slice(1)
            .flatMap((k) => [...names(k)]),
        );
        if (some(at, outer) && some(at, i.vars)) cell = true;
      });
      if (cell) return;
    }
    // `const same = a[i] === b[j]`, and then `table[i][j] = …`: it fills a place for every pair.
    let table = false;
    if (eq)
      all(i.node, (n) => {
        if (!/^(assignment|assignment_expression)$/.test(n.type)) return;
        const to = n.childForFieldName('left');
        if (to && /^subscript(_expression)?$/.test(to.type) && some(names(to), outer) && some(names(to), i.vars))
          table = true;
      });
    if (eq && !table) out.push({ rule: 'nested-loop', node: i.node, sure: 'medium' });
  };
  /** Lists that a function inside this function adds to or takes from. The loop may call it. */
  const afar = new Map<number, Set<string>>();
  const byOthers = (l: Loop) => {
    let home: Node | null = l.node;
    while (home && !FN.has(home.type)) home = home.parent;
    if (!home) return new Set<string>();
    const known = afar.get(home.id);
    if (known) return known;
    const s = new Set<string>();
    all(home, (x) => {
      if (x.id === home!.id || !FN.has(x.type)) return;
      all(x, (y) => {
        const m = y.type === CALL ? /^(\w+)\.\w+$/.exec(fn(y)) : null;
        if (m && CHANGES.test(fn(y))) s.add(m[1]!);
      });
    });
    afar.set(home.id, s);
    return s;
  };
  const still = (n: Node, l: Loop) => {
    const s = names(n),
      m = moving(l);
    // In `sorted(t for t in seen)` the t belongs to the call itself.
    all(n, (x) => {
      if (x.type === 'for_in_clause')
        for (const y of names(x.childForFieldName('left'))) if (!l.vars.has(y)) s.delete(y);
    });
    const o = byOthers(l);
    return ![...s].some((x) => m.has(x) || o.has(x));
  };
  /** Every word in it, the ones after a dot too: `self.xs` has two. */
  const words = (n: Node | null) => {
    const s = new Set<string>();
    if (n) all(n, (x) => void (/identifier$|^this$/.test(x.type) && s.add(x.text)));
    return s;
  };
  /** Every place where a thing gets a second name. Found once for the whole file, because going through it for each find is slow. */
  let renamed: [Node, Node][] | null = null;
  const renames = () => {
    const l: [Node, Node][] = [];
    all(root, (x) => {
      if (!ASSIGN.has(x.type)) return;
      const a = left(x),
        b = right(x);
      if (a && b && /^(identifier|attribute|member_expression)$/.test(b.type)) l.push([a, b]);
    });
    return l;
  };
  const CHANGES =
    /\.(append|extend|add|pop|push|remove|insert|update|clear|splice|shift|unshift|sort|reverse|set|delete|discard|setdefault|popitem|popleft|appendleft|fill)$/;
  /**
   * A list can change without getting a new name: through a second name for it, `del`, or a function that gets it. "yes" means we see it
   * happen in the loop, so the work isn't the same every time. "maybe" means somebody else gets hold of it, so there is no fix.
   */
  const changes = (n: Node, l: Loop): 'yes' | 'maybe' | 'no' => {
    const mine = new Set(args(n).flatMap((x) => [...words(x)]));
    for (let i = 0; i < 2; i++)
      for (const [a, b] of (renamed ??= renames()))
        // A name it gets after the loop is too late to matter.
        if (a.startIndex < l.node.endIndex && (mine.has(b.text) || (mine.has(a.text) && a.type === 'identifier')))
          for (const w of [...words(a), ...words(b)]) mine.add(w);
    let is: 'yes' | 'maybe' | 'no' = 'no';
    all(l.node, (x) => {
      if (is === 'yes' || x.id === n.id) return;
      if (x.type === 'delete_statement' || (x.type === 'unary_expression' && /^delete\b/.test(x.text))) {
        if (some(words(x), mine)) is = 'yes';
      } else if (
        ASSIGN.has(x.type) &&
        /^(subscript|attribute|member_expression|subscript_expression)$/.test(left(x)?.type ?? '')
      ) {
        if (some(words(left(x)), mine)) is = 'yes';
      } else if (x.type === CALL) {
        const f = x.childForFieldName('function'),
          name = fn(x);
        if (f && inside(n, f)) return; // Object.keys(prices).sort() sorts a new list, not the prices.
        if (CHANGES.test(name) && some(words(f?.namedChildren[0] ?? null), mine))
          is = f?.namedChildren[0]?.type === CALL ? 'maybe' : 'yes';
        else if (/^Object\.(assign|define\w+)$/.test(name) && some(words(args(x)[0] ?? null), mine)) is = 'yes';
        else if (
          !LOOKS.test(name) &&
          !READS.test(/(\w+)$/.exec(name)?.[1] ?? '') &&
          !/^(set|list|dict|tuple|enumerate|range|zip|Object\.\w+)$/.test(name) &&
          !CHANGES.test(name) &&
          (args(x).some((q) => !FN.has(q.type) && some(words(q), mine)) ||
            (/^(self|this)\./.test(name) && (mine.has('self') || mine.has('this'))))
        )
          is = 'maybe';
      }
    });
    return is;
  };
  /** Three questions in one loop are one thing to look at, not three. */
  const firsts = new Map<string, Raw>();
  const inLoop = (r: Raw, l: Loop) => {
    const id = `${r.rule} ${l.node.id}`,
      was = firsts.get(id),
      line = r.node.startPosition.row + 1;
    if (!was) {
      firsts.set(id, r);
      out.push(r);
    } else if (line !== was.node.startPosition.row + 1 && !was.also?.includes(line)) (was.also ??= []).push(line);
  };
  /** Fetching a trained model from the disk takes far longer than asking it something. */
  const MODEL_FILE = py
    ? /^((\w+\.)*load_model|joblib\.load|(transformers\.)?pipeline|torch\.load|spacy\.load|(whisper|keras)\.load\w*|\w+\.from_pretrained|SentenceTransformer|YOLO|(cv2\.)?CascadeClassifier)$/
    : /^((tf|mobilenet|cocoSsd|tmImage|use)\.load\w*|pipeline)$/;
  const FILE = py
    ? /^(open|io\.open|(pd|pandas)\.read_(csv|json|excel|table|parquet)|(np|numpy)\.(load|loadtxt|genfromtxt))$/
    : /^(fs\.)?readFileSync$/;
  /** The same file, opened and read on every trip. Not when the loop writes a file too, waits for something, or reads it once. */
  const rereads = (n: Node, f: string, L: Loop) => {
    const a = args(n),
      path = a[0];
    if (!FILE.test(f) || !path || L.kind !== 'for' || (L.few !== null && L.few < 5)) return false;
    if (path.type === 'string' ? /^\w*['"]+\/(proc|sys|dev)\b/.test(path.text) : path.type !== 'identifier')
      return false;
    // `open(name, 'w')` writes, and `mode=how` could.
    if (
      /open$/.test(f) &&
      a.slice(1).some((x) => !/^((mode=)?['"]r[bt]?['"]|(encoding|newline|errors)=.*)$/.test(x.text))
    )
      return false;
    if (!still(n, L) || once(n, L) || only(n, L.node) || pauses(L) || typed(L)) return false;
    let writes = false;
    all(L.node, (x) => {
      if (x.type !== CALL || x.id === n.id) return;
      if (
        /(^|\.)(write\w*|to_(csv|json|excel|parquet)|dump|save\w*|truncate|append\w*FileSync|unlink\w*|rename\w*|replace|remove|run|call|check_\w+|Popen|system|exec\w*|spawn\w*)$/.test(
          fn(x),
        ) ||
        (/open$/.test(fn(x)) &&
          args(x).some((y) => /^(mode=)?['"][^'"]*[wax+]/.test(y.text) && y.id !== args(x)[0]?.id))
      )
        writes = true;
    });
    return !writes && !last(n, L);
  };
  /** `names.get(id)` looks in a list the program has already. */
  const notData = (f: string) =>
    /^(Object|String|Promise|Array|Math|JSON|Map|Set|Reflect|Number)\./.test(f) ||
    (!py && /\.get$/.test(f) && !/^(db|knex)/.test(f));
  /** What a loop goes through when every trip has to be a request of its own. */
  const OWN_WAY = /^(web_?hook|hook|peer|mirror|server|host|target|site|tok|token|device|subscription|subscriber)s?$/i;
  /** A list of tables is short, and each of them is a question of its own. */
  const TABLES = /^_?(table|tbl|collection)_?(name)?$/i;
  /** `url` or `picture.url`, and nothing around it. */
  const isAddress = (n: Node, of: Set<string>) =>
    /^(identifier|member_expression|attribute)$/.test(n.type) &&
    /(^|\.)(\w*_)?(url|uri|href|src)$/i.test(n.text) &&
    of.has(n.text.split('.')[0]!);
  /** `if st.button(…):` around it. */
  const pressed = (n: Node) => {
    for (let p = n.parent; p; p = p.parent)
      if (
        p.type === 'if_statement' &&
        /\b(button|form_submit_button|pressed|clicked)\w*\(/.test(p.childForFieldName('condition')?.text ?? '')
      )
        return true;
    return false;
  };
  let asking: Map<string, Asker> | null = null;
  /** One function that asks is one thing to look at, however many loops call it. */
  const told = new Set<string>();
  /** Functions in this file that ask the web or a database once each time they're called, and don't remember the answer. */
  const askers = () => {
    const m = new Map<string, Asker | null>();
    all(root, (x) => {
      if (!FN.has(x.type)) return;
      const name =
        x.childForFieldName('name')?.text ??
        (x.parent?.type === 'variable_declarator' ? x.parent.childForFieldName('name')?.text : undefined);
      if (!name) return;
      // Two functions with one name: we can't tell which one is meant.
      if (m.has(name)) return void m.set(name, null);
      m.set(name, null);
      const deco = x.parent?.type === 'decorated_definition' ? x.parent.text.slice(0, 200) : '';
      if (/cache|memo|lru/i.test(deco) || /cache|memo/i.test(x.text)) return;
      const seek = (y: Node) => {
        if (m.get(name) || FN.has(y.type) || loopOf(y)) return;
        if (y.type === CALL) {
          const f = fn(y),
            web = (py ? NET_PY : NET_JS).test(f) && !(py && stays(f, y)),
            q = args(y)[0],
            // Handed the whole question or address, it asks something else each time.
            passes =
              !!q &&
              ((q.type === 'identifier' && names(x.childForFieldName('parameters')).has(q.text)) ||
                isAddress(
                  q.type === CALL && args(q).length === 1 ? args(q)[0]! : q,
                  names(x.childForFieldName('parameters')),
                ));
          const given = names(x.childForFieldName('parameters')),
            model = MODEL_FILE.test(f) && !!q && !args(y).some((z) => some(names(z), given));
          // `rows = rows or db.execute(…)` only asks when it wasn't handed the answer.
          let spare = false;
          for (let p = y.parent; p && !/_statement$|^block$/.test(p.type); p = p.parent)
            if (/^(boolean_operator|conditional_expression|ternary_expression)$/.test(p.type)) spare = true;
          if (
            (web && !(passes && q?.type !== 'identifier')) ||
            model ||
            (asksData(y, f) && !passes && !spare && !notData(f))
          )
            m.set(name, {
              rule: model ? 'uncached-recompute' : web ? 'network-in-loop' : 'n-plus-one-query',
              node: x,
              line: y.startPosition.row + 1,
            });
        }
        kids(y).forEach(seek);
      };
      const body = x.childForFieldName('body');
      if (body) seek(body);
    });
    return new Map([...m].filter((e): e is [string, Asker] => !!e[1]));
  };
  /** What a function is told with an @ above it, for the function around `n`. */
  const above_ = (n: Node) => {
    let s = '';
    for (let p = n.parent; p; p = p.parent)
      if (p.type === 'decorated_definition')
        s += kids(p)
          .filter((x) => x.type === 'decorator')
          .map((x) => x.text)
          .join(' ');
    return s;
  };
  const loads = new Map<string, Raw>();
  /** The same file or model, loaded again for every visitor of a Flask page or every click in Streamlit. */
  const again = (n: Node, f: string) => {
    const model = MODEL_FILE.test(f);
    if (!py || !(model || (FILE.test(f) && !/open$/.test(f)))) return;
    const a = args(n)[0];
    if (!a || !/^(string|identifier)$/.test(a.type) || (a.type === 'identifier' && !/^[A-Z_\d]+$/.test(a.text))) return;
    if (a.type === 'string' && kids(a).some((x) => x.type === 'interpolation')) return;
    // The program writes such files itself, so what's in them can change.
    if (!model && /\.to_(csv|json|excel|parquet)\(|\.save\(/.test(text)) return;
    const above = above_(n),
      page = /@\w+\.(route|get|post)\(/.test(above),
      click = /^\s*(import streamlit|from streamlit)\b/m.test(text);
    if (/cache|memo/i.test(above) || (!page && !click) || lazyGlobal(n)) return;
    // Behind a button, it only happens when somebody asks for it.
    if (only(n, root)) return;
    const was = loads.get(page ? 'page' : 'click'),
      line = n.startPosition.row + 1;
    if (was) {
      if (was.node.startPosition.row + 1 !== line && !was.also?.includes(line)) (was.also ??= []).push(line);
      return;
    }
    const r: Raw = { rule: 'uncached-recompute', node: n, sure: 'medium', fix: null, own: page ? VISIT : STREAMLIT };
    loads.set(page ? 'page' : 'click', r);
    out.push(r);
  };
  /** `if "df" not in st.session_state` remembers it too. */
  const lazyGlobal = (n: Node) => {
    for (let p = n.parent; p; p = p.parent)
      if (
        p.type === 'if_statement' &&
        /session_state|is None|not \w+/.test(p.childForFieldName('condition')?.text ?? '')
      )
        return true;
    return false;
  };
  /** `useEffect(() => { fetch(…).then(setData) })`, without the list that says when. */
  const endless = (n: Node) => {
    const a = args(n);
    if (a.length !== 1 || !FN.has(a[0]!.type)) return;
    let asks: Node | null = null,
      sets = false,
      guard = false;
    all(a[0]!, (x) => {
      if (x.type === 'if_statement') guard = true;
      if (x.type !== CALL) return;
      if (NET_JS.test(fn(x))) asks ??= x;
      if (/^set[A-Z]\w*$/.test(fn(x)) && fn(x) !== 'setTimeout' && fn(x) !== 'setInterval') sets = true;
    });
    all(a[0]!, (x) => {
      if (/^set[A-Z]\w*$/.test(x.text) && x.type === 'identifier' && !/^set(Timeout|Interval)$/.test(x.text))
        sets = true;
    });
    if (asks && sets && !guard) out.push({ rule: 'network-in-loop', node: n, sure: 'high', fix: null, own: EFFECT });
  };
  /** `const t = setInterval(…); await work(); clearInterval(t)` only runs next to that work. */
  const brief = (n: Node) => {
    const to = n.parent?.type === 'variable_declarator' ? n.parent.childForFieldName('name')?.text : null;
    let f: Node | null = n.parent;
    while (f && !FN.has(f.type)) f = f.parent;
    if (!to || !f) return false;
    let yes = false;
    const seek = (x: Node) => {
      if (x.type === CALL && fn(x) === 'clearInterval' && args(x)[0]?.text === to) yes = true;
      for (const y of kids(x)) if (!FN.has(y.type)) seek(y);
    };
    seek(f);
    return yes;
  };
  const call = (n: Node, L: Loop | undefined, M: Loop | undefined, loops: Loop[]) => {
    const f = fn(n),
      a = args(n);
    if (
      /(^|\.)setInterval$/.test(f) &&
      num(value(a[1])) < 250 &&
      !stops(value(a[0]) ?? a[0]) &&
      !brief(n) &&
      !shows((value(a[0]) ?? a[0])?.text ?? '') &&
      // What moves on the screen or sends something at a chosen speed isn't asking.
      !/^(this\.)?(send|publish|emit|produce)/i.test(a[0]?.text ?? '') &&
      !/(requestAnimationFrame|clock|frame|draw|render|tick|animat|progress|percent|scroll|drag|blink|spinner|typing|typewriter|marquee)/i.test(
        `${a[0]?.text} ${value(a[0])?.text}`,
      )
    ) {
      out.push({
        rule: 'busy-polling',
        node: n,
        sure: 'medium',
        fix: a[1]!.type === 'number' && !passesOn(value(a[0]) ?? a[0]!) ? calmer(a[1]!, num(a[1]) / 1000) : null,
      });
      return;
    }
    if (
      py &&
      /(^|\.)(basicConfig|setLevel)$/.test(f) &&
      /\bDEBUG\b/.test(n.childForFieldName('arguments')!.text) &&
      !guarded(n) &&
      // A handler only lets through what the logger already lets through.
      !handler(f) &&
      // `root` lets everything through, and each output then picks its own level. That's how Python's guide does it.
      !(
        /setLevel$/.test(f) &&
        [...text.matchAll(/\.setLevel\(\s*(.*)\)/g)].some((m) => !/^([\w.]+\.)?DEBUG$/.test(m[1]!.trim()))
      ) &&
      !/environ|getenv|getattr|settings|\bif\b/.test(n.text)
    ) {
      let d: Node | null = null;
      all(n, (x) => {
        if (
          (x.type === 'attribute' && /DEBUG$/.test(x.text)) ||
          (x.type === 'identifier' && x.text === 'DEBUG' && x.parent?.type !== 'attribute')
        )
          d ??= x;
      });
      if (d)
        out.push({
          rule: 'verbose-logging',
          node: n,
          sure: 'medium',
          fix: level(
            d,
            'Everyday messages stay. Debug ones stop.',
            'If you read the debug messages somewhere, turn them on there instead.',
          ),
        });
      return;
    }
    if (!py && /^(React\.)?useEffect$/.test(f)) endless(n);
    if (!L) again(n, f);
    if (!L || !M || lazy(n, L) || (L === M && last(n, L))) return;
    const batched = loops.some(
        (l) =>
          [...l.vars].some((v) => /^(chunk|batch|page|group)s?$/i.test(v)) ||
          /chunk|batch|,\s*\w*(size|step|\d{2,})\s*\)$/i.test(l.over?.text ?? '') ||
          // `for (let at = 0; at < all.length; at += 50)`
          /^\w+\s*\+=\s*(?!1$)/.test(l.node.childForFieldName('increment')?.text ?? ''),
      ),
      tries = loops.some((l) => [...l.vars].some((v) => /^(attempt|retry|tries|try_?\w*)$/i.test(v)));
    if ((py ? NET_PY : NET_JS).test(f) && !(py && stays(f, n)) && !batched && !tries) {
      const to = a[0];
      // Each of these is another computer, or a message for somebody else.
      if ([...M.vars].some((v) => OWN_WAY.test(v))) return;
      // The lines of a conversation go one after the other, and OpenStreetMap wants one question at a time.
      if (/^\w*(turns|conversation|dialog(ue)?)$/i.test(M.over?.text ?? '') || /nominatim/i.test(to?.text ?? ''))
        return;
      // What somebody picked on their own phone is read from there.
      if (/\buri$/.test(to?.text ?? '') && /\.blob\(\)/.test(n.parent?.parent?.parent?.parent?.text ?? '')) return;
      // Pictures that are all fetched at once can't be fetched better.
      if (to && M.node.type === 'arrow_function' && isAddress(to, M.vars)) return;
      // `session.get("started_at")` looks something up in a dictionary.
      if (/\.get$/.test(f) && to?.type === 'string' && !/[/:.{]/.test(to.text)) return;
      // The picture or sound is already in the address, or every trip asks another computer.
      if (to && (/data_?ur[li]/i.test(to.text) || elsewhere(to, L) || lookedUp(to, L))) return;
      if (typed(M) || untilOne(n, M) || firstThat(n, M) || afterMistake(n, M)) return;
      if (!FN.has(M.node.type)) {
        const m = moving(M);
        let rests = false;
        all(M.node, (x) => {
          if (x.type === CALL && SLEEP.test(fn(x))) rests = true;
        });
        const other = a.some((x) => some(names(x), m));
        // Asking the same address again after a pause is waiting for an answer.
        if (M.kind === 'while' ? rests || other : rests && !other) return;
      }
      // Sent all at once, they at least don't wait for each other.
      inLoop({ rule: 'network-in-loop', node: n, sure: M.node.type === 'arrow_function' ? 'medium' : 'high' }, M);
      return;
    }
    if (django && !batched && !tries && M.kind === 'for' && M === L && savesOne(n, f, M)) {
      inLoop({ rule: 'n-plus-one-query', node: n, sure: 'medium', own: DJANGO_WORDS }, M);
      return;
    }
    if (
      asksData(n, f) &&
      !batched &&
      !tries &&
      M.kind === 'for' &&
      !/^(Object|String|Promise|Array|Math|JSON|Map|Set|Reflect|Number)\./.test(f)
    ) {
      if (notData(f) || claims(M.node) || inTurn(n, M)) return;
      // `inline.model.objects` is another table on every trip.
      const table = /^([\w.]+)\.objects\./.exec(f)?.[1]?.split('.')[0];
      if (table && (M.vars.has(table) || moving(M).has(table))) return;
      if ((a[0] && separate(a[0], M)) || typed(M) || afterMistake(n, M)) return;
      // `for _ in range(limit)` takes the next one from a queue each time.
      if (py && M.vars.has('_') && M.vars.size === 1 && !/\binsert\b/i.test(a[0]?.text ?? '')) return;
      inLoop({ rule: 'n-plus-one-query', node: n, sure: 'high' }, M);
      return;
    }
    const own = /^(?:(?:self|this)\.)?(\w+)$/.exec(f)?.[1];
    // Handed an address, it asks another computer each time.
    const alone = [...M.vars].some((v) => OWN_WAY.test(v)),
      tables = [...M.vars].some((v) => TABLES.test(v)),
      address = a.some((x) => some(names(x), M.vars) && /(url|uri|href|link|feed|endpoint|host)s?\b/i.test(x.text));
    if (own && M.kind === 'for' && !batched && !tries && !address && a.some((x) => some(names(x), M.vars))) {
      const there = (asking ??= askers()).get(own);
      if ((there?.rule === 'network-in-loop' && alone) || (there?.rule === 'n-plus-one-query' && tables)) return;
      // A message or a file goes one at a time anyway, and so does what has to be locked first.
      if (there && (/send|download|upload/i.test(own) || LOCKS.test(own))) return;
      if (there && !told.has(own) && !typed(M) && !untilOne(n, M, true) && !once(n, M) && !inside(n, there.node)) {
        told.add(own);
        inLoop(
          {
            rule: there.rule,
            node: n,
            sure: 'medium',
            inside: { name: own, line: there.line },
            ...(there.rule === 'uncached-recompute' && { own: MODEL_WORDS }),
            ...(there.rule === 'n-plus-one-query' && { own: ONCE_WORDS }),
          },
          M,
        );
      }
      if (there) return;
    }
    // The same, when that function is in another file of the project. A message or a file goes one at a time anyway, and a pressed button
    // only does it once.
    if (
      far &&
      !/send|download|upload/i.test(n.text.slice(0, 80)) &&
      !LOCKS.test(f) &&
      !pressed(n) &&
      M.kind === 'for' &&
      !batched &&
      !tries &&
      !address &&
      a.some((x) => some(names(x), M.vars))
    ) {
      const there = far(f),
        id = there && `${there.file} ${there.name}`;
      if (there?.rule === 'network-in-loop' && alone) return;
      if (there && id && !told.has(id) && !typed(M) && !untilOne(n, M, true) && !once(n, M)) {
        told.add(id);
        inLoop(
          {
            rule: there.rule,
            node: n,
            sure: 'medium',
            inside: { name: there.name, line: there.line, file: there.file },
            ...(there.rule === 'uncached-recompute' && { own: MODEL_WORDS }),
            ...(there.rule === 'n-plus-one-query' && { own: ONCE_WORDS }),
          },
          M,
        );
      }
      if (there) return;
    }
    if (n.type === 'new_expression' ? f === 'RegExp' : /^(re|regex)\.compile$/.test(f)) {
      if (a[0] && still(a[0], L))
        out.push({ rule: 'regex-in-loop', node: n, sure: 'high', fix: hoist(n, L, 'pattern', moving(L)) });
      return;
    }
    if (/^(json\.loads?|JSON\.parse|yaml\.safe_load|yaml\.load|tomllib\.loads?)$/.test(f)) {
      if (a[0] && a[0].type !== 'string' && still(a[0], L) && !once(n, L) && !last(n, L) && !asksOther(n))
        // Broken text is an error. In an `if`, that error may never have come.
        out.push({
          rule: 'parse-in-loop',
          node: n,
          sure: 'high',
          fix: only(n, L.node) ? null : hoist(n, L, 'parsed', moving(L)),
        });
      return;
    }
    if (
      rereads(n, f, L) ||
      (MODEL_FILE.test(f) &&
        a.length > 0 &&
        still(n, L) &&
        !once(n, L) &&
        !only(n, L.node) &&
        (L.few === null || L.few > 2))
    ) {
      out.push({
        rule: 'uncached-recompute',
        node: n,
        sure: 'medium',
        fix: null,
        own: MODEL_FILE.test(f) ? MODEL_WORDS : FILE_WORDS,
      });
      return;
    }
    if (
      ((py
        ? /^(sorted|sum|max|min|set|sha256|hashlib\.\w+|open|\w*\.read_text)$/
        : /^(Object\.(keys|entries|values)|(fs\.)?readFileSync|Math\.(max|min))$/
      ).test(f) &&
        a.length &&
        !['number', 'integer', 'float', 'string'].includes(a[0]!.type)) ||
      (!py && /\.(sort|toSorted)$/.test(f) && /^\[\.\.\./.test(f))
    ) {
      const cnt = a[0] ? count(a[0]) : null;
      // `hashlib.sha256()` starts an empty sum, and every file needs its own.
      if (/^hashlib\./.test(f) && a.every((x) => x.type === 'keyword_argument')) return;
      // The bigger of two numbers is nothing to save. Listing a thing right before going through it costs no more than going through it.
      if (/^(Math\.)?(max|min)$/.test(f) && a.filter((x) => x.type !== 'keyword_argument').length > 1) return;
      if (/^Object\./.test(f) && gone(n)) return;
      // Shuffled anew on every trip, which is the point.
      if (/\b\w*(random|shuffle)\w*\(/i.test(n.text) || /^\s*\.sort\([^)]*\)\s*=>[^)]*random/i.test(n.text)) return;
      // `while True: count = sum(... ask() ...)` only ends when the answer is another one.
      if (L.kind === 'while' && asksOther(n)) return;
      if (once(n, L) || (pauses(L) && (asksOther(n) || /readFileSync|open|read_text/.test(f)))) return;
      if (
        (cnt === null || cnt > 20) &&
        still(n, L) &&
        (names(n).size > (py ? 1 : 0) || /readFileSync|open/.test(f)) &&
        !(
          py &&
          a.length > 1 &&
          /^(max|min)$/.test(f) &&
          a.every((x) => x.type !== 'keyword_argument') &&
          a.length === 2 &&
          names(a[0]!).size < 1
        )
      ) {
        const c = changes(n, L);
        if (c === 'yes') return;
        out.push({
          rule: 'uncached-recompute',
          node: n,
          sure: 'medium',
          fix: c === 'maybe' ? null : hoist(n, L, py ? `${f.replace(/\W/g, '_')}_once` : 'once', moving(L)),
        });
      }
    }
  };
  /** A clock or a meter on the page has to move as often as it does. Asking a server that often is something else. */
  const shows = (t: string) =>
    /(^|[^.\w])set(?!Timeout|Interval|Immediate)[A-Z]\w*\(|\.(textContent|innerText|innerHTML)\s*=[^=]/.test(t) &&
    !/\b(fetch|axios|XMLHttpRequest|await)\b/.test(t);
  /** `if (++tries >= 20) clearInterval(timer)` gives up by itself. */
  const stops = (n: Node | undefined) => {
    const t = n?.text ?? '';
    return (
      /clearInterval\(/.test(t) &&
      [...t.matchAll(/\b(\w+)(?:\+\+|\s*\+=\s*1\b)/g)].some((m) => new RegExp(`\\b${m[1]}\\s*>=?\\s*\\w`).test(t))
    );
  };
  /** A loop that waits for a person to type is as slow as that person. */
  const typed = (l: Loop) => {
    let yes = false;
    all(l.node, (x) => {
      if (x.type === CALL && /^(input|(window\.)?prompt)$/.test(fn(x))) yes = true;
    });
    return yes;
  };
  /** Going down a list until one answers. It mostly stops at the first. */
  const untilOne = (n: Node, l: Loop, leaves = false) => {
    if (FN.has(l.node.type)) return false;
    let yes = false;
    const seek = (x: Node) => {
      if (FN.has(x.type) || FOR.has(x.type) || WHILE.has(x.type)) return;
      if ((x.type === 'break_statement' || (leaves && x.type === 'return_statement')) && x.startIndex > n.endIndex)
        yes = true;
      kids(x).forEach(seek);
    };
    const body = l.node.childForFieldName('body');
    if (body) seek(body);
    return yes;
  };
  /** A return that nothing stands before, or a mistake right after the loop: it tries one address after another, and leaves with the first answer. */
  const firstThat = (n: Node, l: Loop) => {
    if (FN.has(l.node.type)) return false;
    let yes = false;
    const after = l.node.nextNamedSibling;
    if (after && /^(raise|throw)_statement$/.test(after.type) && untilOne(n, l, true)) return true;
    const seek = (x: Node) => {
      if (FN.has(x.type) || FOR.has(x.type) || WHILE.has(x.type)) return;
      if (/^(if_statement|except_clause|catch_clause|elif_clause|else_clause)$/.test(x.type)) return;
      if (x.type === 'return_statement' && x.startIndex > n.startIndex) yes = true;
      kids(x).forEach(seek);
    };
    const body = l.node.childForFieldName('body');
    if (body) seek(body);
    return yes;
  };
  /** Only asked when something went wrong. */
  const afterMistake = (n: Node, l: Loop) => {
    for (let p = n.parent; p && p.id !== l.node.id; p = p.parent)
      if (/^(except_clause|catch_clause)$/.test(p.type)) return true;
    return false;
  };
  /** Is this list gone through on the spot? */
  const gone = (n: Node) => {
    const p = n.parent;
    if (!p) return false;
    if (FOR.has(p.type)) return p.childForFieldName('right')?.id === n.id;
    return (
      p.type === 'member_expression' &&
      /^(forEach|map|filter|flatMap|some|every|find|findIndex|reduce)$/.test(
        p.childForFieldName('property')?.text ?? '',
      )
    );
  };
  /** Right before a return or a break, or in one, it happens once. */
  const last = (n: Node, l: Loop) => {
    if (FN.has(l.node.type)) return false;
    const ends = /^(return_statement|break_statement|raise_statement|throw_statement)$/;
    for (let c: Node | null = n; c && c.id !== l.node.id; c = c.parent) {
      if (ends.test(c.type)) return true;
      if (!/^(block|statement_block)$/.test(c.parent?.type ?? '')) continue;
      for (let s = c.nextNamedSibling; s; s = s.nextNamedSibling)
        if (ends.test(s.type) || /^(sys\.exit|exit|quit|os\._exit|process\.exit)\(/.test(s.text)) return true;
    }
    return false;
  };
  /** `x ??= parse(y)` and `if x is None: x = parse(y)` already remember the answer. */
  const lazy = (n: Node, l: Loop) => {
    let to = '';
    for (let c = n, p = n.parent; p && c.id !== l.node.id; c = p, p = p.parent) {
      if (ASSIGN.has(p.type)) {
        if (/^(\?\?=|\|\|=)$/.test(p.childForFieldName('operator')?.text ?? '')) return true;
        to ||= left(p)?.text ?? '';
      }
      if (!/^(if_statement|elif_clause)$/.test(p.type) || p.childForFieldName('consequence')?.id !== c.id) continue;
      const q = p.childForFieldName('condition')?.text.replace(/^\(|\)$/g, '') ?? '';
      if (
        to &&
        [`!${to}`, `not ${to}`, `${to} is None`, `${to} === undefined`, `${to} === null`, `${to} == null`].includes(q)
      )
        return true;
    }
    return false;
  };
  /** `const at = await place(id); await fetch(at)`: every thing lives somewhere else, so nobody can hand them all over at once. */
  const lookedUp = (n: Node, l: Loop) => {
    const s = names(n);
    let yes = false;
    all(l.node, (x) => {
      if (!ASSIGN.has(x.type) && x.type !== 'variable_declarator') return;
      if (/^await/.test(right(x)?.type ?? '') && x.endIndex < n.startIndex && s.has(left(x)?.text ?? '')) yes = true;
    });
    return yes;
  };
  const elsewhere = (n: Node, l: Loop) =>
    n.type === 'new_expression' &&
    fn(n) === 'URL' &&
    args(n)[0]?.type === 'string' &&
    !!args(n)[1] &&
    some(names(args(n)[1]!), l.vars);
  const handler = (f: string) => {
    const who = f.replace(/\.?setLevel$/, '');
    return /handler$/i.test(who) || (/^\w+$/.test(who) && new RegExp(`\\b${who}\\s*=\\s*[\\w.]*Handler\\(`).test(text));
  };
  /** Different statements can't be asked in one go: a list of them, one for each table, or one that sets something up. */
  const separate = (q: Node, l: Loop) => {
    // SQLAlchemy wants `text(...)` around a statement.
    if (q.type === CALL && /(^|\.)text$/.test(fn(q)) && args(q)[0]) q = args(q)[0]!;
    let from: Node | null = q;
    if (q.type === 'identifier' && !l.vars.has(q.text)) {
      from = null;
      all(l.node, (x) => {
        if (ASSIGN.has(x.type) && left(x)?.text === q.text) from = right(x);
      });
    }
    const whole = from as Node | null;
    if (!whole) return false;
    const head = whole.type === 'binary_operator' ? kids(whole)[0]! : whole;
    return (
      (head.type === 'identifier' && l.vars.has(head.text)) ||
      /^[rbuf]*["'`]+\s*(PRAGMA|CREATE|ALTER|DROP|SET|GRANT|ANALYZE|VACUUM)\b/i.test(whole.text) ||
      /\b(FROM|INTO|UPDATE|TABLE)\s+(?:\w+\.)?["'`]?(%s|\{|\$\{)/i.test(whole.text)
    );
  };
  /** Does this name only go up by one inside the loop? */
  const counter = (name: string, l: Loop) => {
    let up = 0,
      other = 0;
    all(l.node, (x) => {
      if (!ASSIGN.has(x.type) && x.type !== 'update_expression') return;
      if (x.type === 'update_expression' ? names(x).has(name) : left(x)?.text === name)
        if (/^(\w+\s*\+=\s*1|\w+\+\+|\+\+\w+)$/.test(x.text)) up++;
        else other++;
    });
    return up === 1 && !other;
  };
  /** The parts of `a and b and c`. */
  const wholeAnd = (n: Node): Node[] =>
    n.type === 'boolean_operator' && n.childForFieldName('operator')?.text === 'and'
      ? kids(n).flatMap(wholeAnd)
      : n.type === 'boolean_operator'
        ? []
        : [n];
  /** Inside `if (key === "size")` it happens for one trip round the loop, not for all of them. */
  const once = (n: Node, l: Loop) => {
    for (let c = n, p = n.parent; p && c.id !== l.node.id; c = p, p = p.parent) {
      if (!/^(if_statement|elif_clause)$/.test(p.type) || p.childForFieldName('consequence')?.id !== c.id) continue;
      let q = p.childForFieldName('condition');
      while (q?.type === 'parenthesized_expression') q = q.namedChildren[0] ?? null;
      const k = q ? kids(q) : [];
      // `if field.name == "tags" and …`: names are there once.
      const named = [q, ...(q?.type === 'boolean_operator' ? wholeAnd(q) : [])].some((x) => {
        const m = /^(\w+)\.(name|key|slug|id) ={2,3} (["'])[^"']*\3$/.exec(x?.text ?? '');
        return !!m && l.vars.has(m[1]!);
      });
      if (named) return true;
      if (k.length === 2 && q!.children.some((x) => x && /^(={2,3}|is)$/.test(x.type))) {
        const [x, y] = k as [Node, Node];
        if ((l.vars.has(x.text) && still(y, l)) || (l.vars.has(y.text) && still(x, l))) return true;
        // `if tries == 10`, where tries only ever goes up by one.
        if (x.type === 'identifier' && !Number.isNaN(num(y)) && counter(x.text, l)) return true;
      }
    }
    return false;
  };
  /**
   * An answer can only be kept if the function does nothing but work it out: it gets numbers that go down, calls nobody else, and reads
   * nothing that can change.
   */
  const simple = (n: Node, name: string) => {
    const body = n.childForFieldName('body'),
      given = kids(n.childForFieldName('parameters')!).map((p) =>
        p.type === 'identifier' ? p.text : p.type === 'typed_parameter' ? (p.namedChildren[0]?.text ?? '') : '',
      ),
      own = new Set(given),
      down = new Set<string>();
    if (!body || given.includes('')) return false;
    let ok = true;
    all(body, (x) => {
      if (x.type === 'assignment' && left(x)?.type === 'identifier') own.add(left(x)!.text);
      if (x.type === CALL && fn(x) === name)
        for (const q of args(x)) if (/^\w+\s*-\s*\d+$/.test(q.text)) down.add(/^\w+/.exec(q.text)![0]);
    });
    all(body, (x) => {
      if (
        /^(global_statement|nonlocal_statement|yield|await|list|dictionary|set|\w+_comprehension|subscript|keyword_argument|lambda)$/.test(
          x.type,
        )
      )
        ok = false;
      if (ASSIGN.has(x.type) && left(x)?.type !== 'identifier') ok = false;
      if (x.type === CALL && fn(x) !== name && !/^(len|min|max|abs|int|float|str|round|sum|pow)$/.test(fn(x)))
        ok = false;
      if (
        x.type === 'identifier' &&
        !own.has(x.text) &&
        x.text !== name &&
        x.parent?.type !== CALL &&
        (assigned.get(x.text) ?? 0) !== 1
      )
        ok = false;
    });
    return ok && given.every((p) => down.has(p));
  };
  /** A function that calls itself twice with a smaller number does the same sums over and over, unless it remembers them. */
  const twice = (n: Node) => {
    const name =
      n.childForFieldName('name')?.text ??
      (n.parent?.type === 'variable_declarator' ? n.parent.childForFieldName('name')?.text : undefined);
    if (!name) return;
    const deco = n.parent?.type === 'decorated_definition' ? n.parent.text.slice(0, 200) : '';
    if (/cache|memo/i.test(deco) || /memo|cache/i.test(n.text)) return;
    const hits: Node[] = [];
    all(n, (x) => {
      if (x.type === CALL && fn(x) === name && args(x).some((q) => /^\w+\s*-\s*\d+$/.test(q.text))) hits.push(x);
    });
    const b = hits[0]?.parent;
    if (
      hits.length < 2 ||
      !b ||
      !/binary/.test(b.type) ||
      !hits.slice(1).some((h) => {
        for (let p = h.parent; p; p = p.parent) if (p.id === b.id) return true;
        return false;
      })
    )
      return;
    const r = row(n),
      // Shebangs, the file's own description and lines from the __future__ have to stay on top.
      top = kids(root),
      at = top.findIndex(
        (x, i) =>
          x.type !== 'future_import_statement' &&
          !(i === 0 && x.type === 'expression_statement' && x.namedChildren[0]?.type === 'string'),
      ),
      free = at >= 0 && (at === 0 || row(top[at]!) > top[at - 1]!.endPosition.row),
      has = top.some(
        (x) =>
          x.type === 'import_statement' &&
          row(x) < r &&
          /^import\s+([\w.]+(\s+as\s+\w+)?\s*,\s*)*functools\s*(,|$)/.test(x.text),
      ),
      method = pad(r) !== '';
    out.push({
      rule: 'uncached-recompute',
      node: n,
      sure: 'high',
      fix:
        py && !method && !deco && (has || free) && simple(n, name)
          ? {
              edits: [
                ...(has ? [] : [{ line: row(top[at]!) + 1, remove: 0, add: ['import functools'] }]),
                { line: r + 1, remove: 0, add: ['@functools.lru_cache(maxsize=None)'] },
              ],
              changed: 'It remembers answers it has already worked out.',
              careful: 'It keeps every answer in memory, and it only works for inputs like numbers and text.',
            }
          : null,
    });
  };
  /** "a" + b, or "%s" % b. But 1 + b.count(",") is a number, even though it has text inside. */
  const joined = (n: Node): boolean =>
    /^(string|concatenated_string)$/.test(n.type) || (n.type === 'binary_operator' && kids(n).some(joined));
  /** `s = s + x` */
  const adds = (x: Node, name: string) =>
    new RegExp(`^${name.replace(/[.$]/g, '\\$&')}\\s*\\+`).test(right(x)?.text ?? '');
  /** `list.innerHTML += item`: the browser takes the whole list apart and builds it again, for every item. */
  const grows = (n: Node, l: Loop) => {
    if (n.childForFieldName('operator')?.text !== '+=') return;
    const id = `${l.node.id} ${left(n)!.text}`;
    // `box.innerHTML += x` for every box is another box each time.
    const box = names(left(n)!);
    let other = some(box, l.vars);
    all(l.node, (x) => void (other ||= ASSIGN.has(x.type) && left(x)?.type === 'identifier' && box.has(left(x)!.text)));
    if (built.has(id) || other || once(n, l) || last(n, l)) return;
    built.add(id);
    out.push({ rule: 'string-concat-loop', node: n, sure: 'high', fix: null, own: LIST_WORDS });
  };
  /** Text that is built in one function is one find, however many lines add to it. */
  const built = new Set<string>();
  const concat = (n: Node, l: Loop) => {
    const t = n.childForFieldName('left')!;
    // `while name in taken: name += "x"` looks for a free name and stops at the first one.
    if (
      l.kind === 'while' &&
      t &&
      names(l.node.childForFieldName('condition')).has(t.text) &&
      / in /.test(l.node.childForFieldName('condition')!.text)
    )
      return;
    let r = right(n);
    if (!t || !r) return;
    // A few tries, each with one more line, never make a long text.
    if ([...l.vars].some((v) => /^(attempt|retry|tries)$/i.test(v))) return;
    if (n.type === 'assignment') {
      // `s = s + x` is `s += x`, written out.
      let first: Node | null = r;
      while (first?.type === 'binary_operator' && first.childForFieldName('operator')?.text === '+')
        first = first.childForFieldName('left');
      if (first?.id === r.id || first?.type !== 'identifier' || first.text !== t.text) return;
      r = r.childForFieldName('right')!;
    } else if (n.childForFieldName('operator')?.text !== '+=' && !/\+=/.test(n.text)) return;
    const long = n.type === 'assignment';
    const stringy =
      /^(string|concatenated_string)$/.test(r.type) ||
      (r.type === CALL && fn(r) === 'str') ||
      (r.type === 'binary_operator' && joined(r));
    let home: Node = l.node;
    while (home.parent && !FN.has(home.type)) home = home.parent;
    let start: Node | null = null,
      again = false;
    all(home, (x) => {
      const to = x.type === 'assignment' ? left(x) : null;
      if (!to || (to.text !== t.text && !(/pattern|tuple/.test(to.type) && names(to).has(t.text)))) return;
      // Started over on every trip? Then it never grows long.
      if (x.startIndex >= l.node.startIndex && x.endIndex <= l.node.endIndex)
        again ||= x.id !== n.id && !adds(x, t.text);
      else if (/^f?['"]{2}$/.test(right(x)?.text ?? '')) start = x;
    });
    if (again || t.type === 'subscript' || l.vars.has(t.text) || (!stringy && !start)) return;
    // Inside `if not text`, it only happens while there is no text yet.
    for (let c: Node = n, p = n.parent; p && c.id !== l.node.id; c = p, p = p.parent)
      if (p.type === 'if_statement' && p.childForFieldName('consequence')?.id === c.id) {
        const parts = (p.childForFieldName('condition')?.text ?? '').split(/\s+and\s+/);
        if (parts.some((q) => q === `not ${t.text}` || q === `${t.text} == ""` || q === `${t.text} == ''`)) return;
      }
    if (last(n, l)) return;
    // `path += "/" + part; make(path)` needs every text on the way.
    let handed = false;
    all(l.node, (x) => {
      if (x.type !== CALL || x.startIndex < n.endIndex || x.parent?.type !== 'await') return;
      if (args(x).some((y) => names(y).has(t.text))) handed = true;
    });
    if (handed) return;
    let fix: Fix | null = null;
    const s = start as Node | null,
      st = n.parent!;
    if (
      s &&
      !long &&
      t.type === 'identifier' &&
      l.kind === 'for' &&
      s.endPosition.row === row(l.node) - 1 &&
      pad(row(s)) === pad(row(l.node)) &&
      row(st) === st.endPosition.row &&
      lines[row(st)]!.trim() === n.text
    ) {
      let reads = 0;
      all(l.node, (x) => {
        if (x.type === 'identifier' && x.text === t.text) reads++;
      });
      const v = `${t.text}_parts`;
      // Somebody inside this function, or everybody, can look at the text while it grows.
      all(home, (x) => {
        if (/^(global|nonlocal)_statement$/.test(x.type) && names(x).has(t.text)) reads = 9;
        if (x.type !== 'identifier' || x.text !== t.text) return;
        for (let p = x.parent; p && p.id !== home.id; p = p.parent) if (FN.has(p.type)) reads = 9;
      });
      if (reads === 1 && !everyName().has(v) && !caught(l.node, null)) {
        const p = pad(row(s)),
          end = l.node.endPosition.row;
        fix = {
          edits: [
            { line: row(s) + 1, remove: 1, add: [`${p}${v} = []`] },
            { line: row(st) + 1, remove: 1, add: [`${pad(row(st))}${v}.append(${r.text})`] },
            { line: end + 2, remove: 0, add: [`${p}${t.text} = "".join(${v})`] },
          ],
          changed: 'It collects the pieces and joins them once at the end.',
          careful: 'Every piece has to be text already, as it was before.',
        };
      }
    }
    const id = `${home.id} ${t.text}`;
    if (built.has(id)) return;
    built.add(id);
    out.push({ rule: 'string-concat-loop', node: n, sure: 'medium', fix });
  };
  const BIG = py ? /^(pandas|numpy)$/ : /^(lodash|moment|jquery|rxjs|underscore)$/;
  const heavy = (n: Node) => {
    let mod = '',
      as = '';
    if (py) {
      const m = /^import\s+([\w.]+)(?:\s+as\s+(\w+))?\s*$/.exec(n.text);
      if (m) {
        mod = m[1]!.split('.')[0]!;
        as = m[2] ?? m[1]!;
      }
    } else {
      const m =
        /^import\s+(?:\*\s+as\s+)?(\w+)\s+from\s+['"]([\w-]+)['"]/.exec(n.text) ??
        (n.type === 'variable_declarator' ? /^(\w+)\s*=\s*require\(['"]([\w-]+)['"]\)/.exec(n.text) : null);
      if (m) {
        as = m[1]!;
        mod = m[2]!;
      }
    }
    if (!mod || !BIG.test(mod) || !uses) return;
    if (py) {
      // Something else in the project works with it or brings it along.
      if (uses.has('data')) return;
      // Reading a table or adding numbers is easy without it. Grouping, joining and drawing isn't.
      const small =
        mod === 'pandas'
          ? /^(read_csv|read_json|DataFrame)$/
          : /^(array|mean|average|median|std|sum|min|max|abs|sqrt|round|floor|ceil|pi|random|arange|zeros|ones|exp|log)$/;
      const used = [...text.matchAll(new RegExp(`(?<![\\w.])${as.replace(/\./g, '\\.')}\\.(\\w+)`, 'g'))]
        .map((x) => x[1]!)
        .filter((x) => x !== mod);
      if (!used.length || !used.every((x) => small.test(x))) return;
      if (
        mod === 'pandas' &&
        /\.(groupby|merge|join|pivot\w*|resample|rolling|corr|describe|fillna|dropna|interpolate|to_(excel|sql|parquet|html|datetime|numpy)|plot|apply|value_counts|get_dummies)\(/.test(
          text,
        )
      )
        return;
    }
    // It's there if you have it, and fine if you don't.
    for (let p = n.parent; p; p = p.parent)
      if (p.type === 'try_statement' && /except\s*\(?\s*(ImportError|ModuleNotFoundError)/.test(p.text)) return;
    const k = uses.get(mod) ?? 0;
    void as;
    if (k > 0 && k <= 2) out.push({ rule: 'heavy-dependency', node: n, sure: 'medium' });
  };
  // Without the counts, somebody only wants to know which functions ask.
  if (uses) visit(root, []);
  return { out, askers };
}
/** How often each large library is used, over the whole project. */
export function bigUses(files: { text: string; lang: Lang }[]) {
  const m = new Map<string, number>();
  for (const { text, lang } of files) {
    if (lang === 'actions') continue;
    // Libraries that need pandas or numpy themselves, or are fed with them.
    if (
      lang === 'python' &&
      /^\s*(?:import|from)\s+(scipy|sklearn|skimage|matplotlib|seaborn|plotly|altair|torch|torchvision|tensorflow|keras|cv2|joblib|gensim|streamlit|gradio|xgboost|lightgbm|catboost|shap|statsmodels|librosa|transformers|datasets|faiss|sentence_transformers|onnxruntime|xarray|geopandas|pyarrow|polars|dask|numba|yfinance|folium|openpyxl|bokeh|dash|pygame|sounddevice|PIL|moviepy|mediapipe|ultralytics)\b/m.test(
        text,
      )
    )
      m.set('data', 1);
    const re =
      lang === 'python'
        ? /^\s*import\s+([\w.]+)(?:\s+as\s+(\w+))?\s*$/gm
        : /(?:import\s+(?:\*\s+as\s+)?(\w+)\s+from\s+['"]([\w-]+)['"]|(\w+)\s*=\s*require\(['"]([\w-]+)['"]\))/g;
    for (const x of text.matchAll(re)) {
      const mod = lang === 'python' ? x[1]!.split('.')[0]! : (x[2] ?? x[4])!,
        as = lang === 'python' ? (x[2] ?? x[1]!) : (x[1] ?? x[3])!;
      m.set(
        mod,
        (m.get(mod) ?? 0) +
          [...text.matchAll(new RegExp(`(?<![\\w.])${as.replace(/[.$]/g, '\\$&')}\\s*[.(]`, 'g'))].length,
      );
    }
  }
  return m;
}
export type { Edit };
