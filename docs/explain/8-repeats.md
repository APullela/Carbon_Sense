# Repeats and the gate

**What it does.** Finds checks that ran again for nothing, and stops the next ones.

## The one idea: a number for all the files

Git gives every state of a project a number, called the **tree**. Change one letter in one file and the tree changes. Put the letter back and the old tree comes back. So two runs with the same tree looked at exactly the same files.

- `packages/repeats/src/index.ts` sorts the runs by time, remembers which check passed on which tree, and calls a later run with the same pair a repeat, if the first one had ended before the later one started. Without that last part our first count was too high.
- `gate/gate.mjs` runs on GitHub, in front of a check. It asks GitHub for earlier runs of the same check with the same tree. It only skips if every step of this job really ran back then. A run that was skipped itself doesn't count.
- `packages/helper/src/once.ts` does the same on your computer, and also looks at files you haven't added to git yet.

## What it still gets wrong

- **Pull requests.** GitHub tests a pull request mixed with the newest main branch, but its number for the files is the one without the mix. In 239 of 240 merges we looked up, the two were the same. The gate can still be fooled when a branch has a pull request and also runs its checks on every push.
- **What `once` can't see.** It compares your files, a few settings files such as `.env`, and the installed packages. It doesn't see a variable you set in the terminal, any other file git ignores, or what a website answers. If your command depends on one of those, add `--again`.

## It isn't a new idea

A free tool called [skip-duplicate-actions](https://github.com/fkirc/skip-duplicate-actions) has skipped repeats since 2020. It compares the same number for the files. But only 1 of the 44 projects we read has it in its checks, and with this very part switched off. So the missing piece isn't the skipping. It's that nobody sees the repeats, and that adding a skip by hand is scary, because a wrong one hides mistakes. That's what the finder and the gate writer are for. `tools/others.mjs` does the counting.

## A mistake that a test found

Git saves time by looking at a file's length and time before it reads the file. `once` works on a copy of git's list, and the copy was newer than the original. So when somebody changed `one` to `two` in the same second, git believed nothing had changed. Now the copy keeps the old time, and git reads the file when it isn't sure.

## The one place with AI

`apps/web/src/lib/server/reader.ts` sends one check to a language model at Groq and asks: which of these jobs only look at the files? The answer has to have a fixed shape. Then `checkAnswer` in `packages/repeats/src/place.ts` takes it apart, and `place` writes the new lines. Read those two functions first. They are the reason we can let an AI near somebody's project.

**Does our code break anybody's file?** `tools/places.mjs` puts a gate into every job it can in 1,010 real workflow files, takes it out again, and compares. The first time, it broke one of them: a project had given a step a nickname, and the gate landed in the wrong column. Now it breaks none. We also gave every changed file to [actionlint](https://github.com/rhysd/actionlint), a free tool that knows GitHub's own rules. It found nothing new. To be sure it looks, we misspelled the gate's name on purpose in 300 files, and it complained. `places.mjs` doesn't run the changed checks, so that part isn't proven. On December 26 we did the same with 852 files from smaller projects: 1,150 gates, and nothing else changed in any of them. We also read all 212 jobs that the plain rules call safe to skip there. One was wrong, a test that tries things by chance, and the rules know that word now.

Two more rules came from trying it on real projects:

- **A job that makes something for a later job never gets a gate.** If it were skipped, the later job would find nothing there and break. `feeds` in `place.ts` looks for this.
- **"Not sure" is a question for a person.** Somebody who knows the job can tick a box, and then our code writes the lines. The page shows what a short command such as `npm run css` stands for, to help them decide. A job that sends something can't be ticked.

## Questions to check yourself

1. Somebody changes a word and changes it back. Does the gate skip the second check? Why?
2. The AI says a job with `npm publish` is safe to skip. What happens?
3. Why does the gate never skip a check that a timer started?
4. A job called `build` saves a file, and a job called `try it` picks the file up. What would go wrong if the gate skipped `build`?
