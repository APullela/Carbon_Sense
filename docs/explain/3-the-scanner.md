# The scanner

**Where:** `packages/scan/`, and `apps/web/src/lib/scan.worker.ts`

The scanner looks for 13 kinds of waste in Python, JavaScript, TypeScript and GitHub Actions files, and for 6 of them in Java. It runs in your browser. Your code isn't sent anywhere.

**It reads code like a sentence, not like a search.** A library called tree-sitter turns a file into a tree: this is a loop, inside it is a call, the call has these words. Then each rule asks a question about the tree. For example, "Is there a loop with a `json.loads` inside, where the text being read never changes in the loop?"

A plain word search for `json.loads` would find hundreds of places that are fine. The tree lets us check what is around it.

**It would rather miss something than bother you.** Each rule has a list of things that make it stay quiet, like a loop that only runs three times. Next to each finding we also say when that code is fine.

**How we know it works.** `testset.ts` has 30 short pieces of wasteful code and 30 traps: code that looks wasteful and isn't. `npm run check` runs all 60. Today it finds 30 of 30 and is fooled by 0 of 30. We wrote those examples ourselves, and real projects are harder. So we also ran it on projects it had never seen, eleven times. On large, well-known ones 12 of 48 finds were wrong, then 15 of 35, then 9 of 49. On 63 school and student projects it was 52 of 117, because many of those keep copies of whole libraries, and because a loop that waits for a person to type isn't waste. On 45 hackathon projects it was 6 of 28, on 93 small Java projects 2 of 32, and in the last five rounds, on 300 more small projects, 61 of the 357 we read. After each round we fixed what caused the mistakes. The AI sorted right from wrong, and no person has checked that yet. It's all in [the scanner on real code](../scanner-on-real-code.md).

**Fixes.** Some findings come with a fix that a template writes, but never in Java. It only changes the lines it shows you. When it can't be sure that the program would still say the same, there is no fix, only the find. For others you can copy a question for Claude, or ask Claude on the site if the owner has turned that on.

## Check yourself

1. Why isn't searching for words enough?
2. What is a trap, and why do we need them?
3. Our score is 30 out of 30. Why were 52 of 117 finds wrong on student projects?
