import { beforeAll, describe, expect, it } from 'vitest';
import { JAVA, scan, type Tools } from './index.ts';
import { nodeTools } from './node.ts';
let tools: Tools;
beforeAll(async () => {
  tools = await nodeTools();
});
const inClass = (body: string, top = '') =>
    `${top}\npublic class A {\n  void go() throws Exception {\n${body}\n  }\n}\n`,
  find = async (body: string, top = '', path = 'src/A.java') =>
    (await scan([{ path, text: inClass(body, top) }], tools)).map((f) => f.rule);
const WASTE: [string, string, string][] = [
  ['waits with an empty loop', 'busy-polling', 'while (!done) { }'],
  ['waits with an empty loop and no braces', 'busy-polling', 'while (!done);'],
  [
    'asks 200 times a second',
    'busy-polling',
    'while (clicked == null) { try { Thread.sleep(5); } catch (InterruptedException e) { } }',
  ],
  [
    'asks the database for each pupil',
    'n-plus-one-query',
    'for (Pupil p : pupils) { Grade g = gradeRepository.findById(p.getId()); show(g); }',
  ],
  [
    'saves each seat by itself with Spring',
    'n-plus-one-query',
    'for (String seat : seats) db.update("INSERT INTO items(id, seat) VALUES (?, ?)", id, seat);',
  ],
  [
    'asks in a method of its own',
    'n-plus-one-query',
    'for (Pupil p : pupils) { show(grade(p)); } } Grade grade(Pupil p) { return gradeRepository.findById(p.getId());',
  ],
  [
    'works the same numbers out again',
    'uncached-recompute',
    'return; } int fib(int n) { if (n < 2) return n; return fib(n - 1) + fib(n - 2);',
  ],
  [
    'asks with a prepared question',
    'n-plus-one-query',
    'for (int id : ids) { ask.setInt(1, id); ResultSet r = ask.executeQuery(); show(r); }',
  ],
  [
    'asks again for every row',
    'n-plus-one-query',
    'while (rows.next()) { ResultSet r = other.executeQuery("select 1"); show(r); }',
  ],
  [
    'opens an address for each name',
    'network-in-loop',
    'for (String n : names) { InputStream in = new URL(BASE + n).openStream(); read(in); }',
  ],
  [
    'makes the same pattern each time',
    'regex-in-loop',
    'for (String l : lines) { Matcher m = Pattern.compile("[a-z]+").matcher(l); show(m); }',
  ],
  [
    'reads a file into one text',
    'string-concat-loop',
    'String all = ""; String line; while ((line = in.readLine()) != null) { all += line + "\\n"; }',
  ],
  [
    'the same, written out',
    'string-concat-loop',
    'String all = ""; while (in.hasNextLine()) { all = all + in.nextLine(); }',
  ],
];
const FINE: [string, string, string?][] = [
  ['a checksum that takes one more line', 'for (String line : lines) { digest.update(line.getBytes()); }'],
  ['a bar that shows how far it is', 'for (String line : lines) { bar.update("Working on " + line); }'],
  ['a pause of a second', 'while (!done) { Thread.sleep(1000); }'],
  ['a loop that takes the next piece', 'while (queue.poll() != null) { }'],
  ['a loop with an end in sight', 'while (System.currentTimeMillis() < end) { Thread.sleep(10); }'],
  ['a loop that does work', 'while (!done) { draw(); Thread.sleep(10); }'],
  ['a robot that holds its motor', 'while (motor.isBusy()) { }', 'import com.qualcomm.robotcore.hardware.DcMotor;'],
  [
    'three fixed names',
    'String[] names = {"a", "b", "c"}; for (String n : names) { read(new URL(BASE + n).openStream()); }',
  ],
  ['one question before the loop', 'for (Pupil p : pupilRepository.findAll()) { show(p); }'],
  ['a loop that waits for a person', 'while (on) { int id = keys.nextInt(); show(ask.executeQuery("select " + id)); }'],
  [
    'the first server that answers',
    'for (String s : servers) { in = new URL(s).openStream(); if (in != null) break; }',
  ],
  ['a pattern that changes', 'for (String w : words) { show(Pattern.compile(w)); }'],
  ['a number that grows', 'int sum = 0; while (in.hasNextInt()) { sum += in.nextInt(); }'],
  [
    'numbers it keeps',
    'return; } int fib(int n) { if (memo[n] > 0) return memo[n]; return memo[n] = fib(n - 1) + fib(n - 2);',
  ],
  ['a sum that goes down one way', 'return; } int sum(int n) { if (n < 1) return 0; return n + sum(n - 1);'],
  [
    'a method that remembers',
    'for (Pupil p : pupils) { show(grade(p)); } } Grade grade(Pupil p) { return cache.computeIfAbsent(p, x -> gradeRepository.findById(x.getId()));',
  ],
  ['a short text', 'String s = ""; for (int i = 0; i < 5; i++) { s += i; }'],
  [
    'text that starts again for each line',
    'for (String[] row : rows) { String s = ""; for (String c : row) { s += c; } show(s); }',
  ],
  [
    'code that only stands in the loop',
    'for (Button b : buttons) { b.onClick(() -> { show(gradeRepository.findById(1)); }); }',
  ],
];
describe('Java', () => {
  it.each(WASTE)('finds: %s', async (_, rule, body) => expect(await find(body)).toEqual([rule]));
  it.each(FINE)('leaves alone: %s', async (_, body, top) => expect(await find(body, top)).toEqual([]));
  it('says which patterns it knows', () =>
    expect([...new Set(WASTE.map((w) => w[1]))].sort()).toEqual([...JAVA].sort()));
  it('leaves tests out', async () => {
    for (const path of ['src/test/java/A.java', 'src/ATest.java', 'src/TestA.java'])
      expect(await find('while (!done);', '', path)).toEqual([]);
    expect(await find('while (!done);', '', 'src/Contest.java')).toEqual(['busy-polling']);
  });
  it('one loop is one find, with the other lines beside it', async () => {
    const [f, ...more] = await scan(
      [
        {
          path: 'A.java',
          text: inClass('for (P p : ps) {\n a.save(b.get(p));\n aRepo.findById(p.x);\n bRepo.findById(p.y);\n}'),
        },
      ],
      tools,
    );
    expect(more).toEqual([]);
    expect(f).toMatchObject({ line: 6, also: [7], fix: null });
  });
  it('says so when a language couldn’t be loaded', async () => {
    const skipped: string[] = [];
    await scan([{ path: 'A.java', text: 'class A { }' }], { ...tools, langs: {} }, { skip: (p) => skipped.push(p) });
    expect(skipped).toEqual(['A.java']);
  });
});
