# The problem, in one page

This is a draft to argue with. The team writes its own entry in its own words, and should check every number here first.

**In one sentence:** when a change to a project has passed its checks and gets merged, a computer checks the very same files again, and nobody notices.

## Who has it

Everybody who keeps code on GitHub with automatic checks: open projects, companies, school clubs. The people who pay for it are the ones who wait for the check, and whoever buys the electricity.

## How big is it

- **1 in 12.** We read 40,742 finished runs of 44 of the most-starred projects on GitHub on December 23, 2026. 14,306 of them checked code. 1,162 of those ran again after the same check had passed on the same files, letter for letter. One busy project, ultraworkers/claw-code, made 424 of them. Without it the count is 1 in 18.
- **It's probably 1 in 13.** On December 24 we read the same projects again and found a mistake in our own rule. It compares files, but doesn't ask whether the first check had ended when the second one started. In 83 of 1,177 repeats it hadn't, so nobody knew the answer yet. Without those, 1,094 of 14,303 are left. The site and the finder still use the first rule.
- **Did both runs really see the same files?** GitHub tests a pull request mixed with the newest main branch. We looked at 240 of the merges, picked at random. In 239 the change already had all of main in it, so the files were the same.
- **1,117 of the 1,162 came with a merge.** The change had just passed. In the middle case, the second run came 5 minutes after the first.
- **Only 8 of the 1,162 ended differently.** So the other 1,154 told nobody anything new.
- **One run is small, all of them aren't.** Researchers measured the checks of 396 Java projects on one computer: 10 Wh for an average run, 0.8 Wh for the one in the middle, and 22 kWh for an average project with all its runs. [Perez and others, 2024](https://arxiv.org/html/2410.15816v2)

You can count it yourself: `node tools/repeats.mjs an-empty-folder`. The result is in `data/repeats.json`.

## Why it still happens

- GitHub starts a check for the change, and another one for the main branch. The two don't know about each other.
- Nobody sees it. A repeat looks like any other green mark.
- The usual advice is to write rules by hand, such as "don't run this when only a text file changed". People have to know the rule, write it, and keep it right.
- Skipping the wrong check is scary. So people leave it.

## What we built

1. **A finder.** Type a public project, and see its repeats in a few seconds.
2. **A gate.** Two lines in front of a check. It compares git's own number for all the files with the earlier runs that passed. Same number: skip. Anything unclear: run.
3. **`carbonsense once`.** The same idea for a slow command on your own computer.

## Where the AI is, and why it has to be there

One step: **is this job safe to skip?** A job called "test" can also post to a chat. A job called "release" can be nothing but a test. Names lie, and thousands of projects write their checks in thousands of ways. We tried: our plain rules read 598 real jobs from 40 of those projects and couldn't decide 502 of them (`node tools/reads.mjs`). A language model can read a file it has never seen. We still have to score ours, which needs the owner's key.

| Step                                                  | Who does it                                                                                                                    |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Find the repeats                                      | Plain code. It's a comparison of numbers, so AI would only make it worse                                                       |
| Say for each job: only checks, does more, or not sure | **AI**, `gpt-oss-120b` on Groq                                                                                                 |
| Check that answer                                     | Plain code. The job must exist, the words the AI quotes must be in the file, and a list of things that send can't be overruled |
| Write the lines                                       | Plain code. The AI never writes a line of anybody's file                                                                       |
| Put them in the project                               | A person                                                                                                                       |

If the AI is wrong in one direction, a check runs once too often. If it's wrong in the other direction, a check that does something else gets skipped after a merge. That's the mistake that matters, so "not sure" always means "run".

## What it doesn't solve

- Files can be the same while the world outside has changed: a new version of a package, a website that a test asks. So a pass only counts for seven days, and checks on a timer always run.
- We counted famous projects. Smaller ones may be different.
- We count runs, not electricity. GitHub doesn't say how much each run uses or where its computers stand.
- Runs for pull requests aren't counted as repeats, because GitHub mixes them with the newest main branch.

## How we'd know that it works

The number of repeats in a project, four weeks before and four weeks after it puts in the gate. The finder can count both. So far it was tried in one project, this one: [the check took 39 seconds](https://github.com/APullela/Carbon_Sense/actions/runs/51513728984), and [the next push, with the same files, stopped after 6](https://github.com/APullela/Carbon_Sense/actions/runs/51513877844). Nobody outside the team has tried it yet.

## Two ideas for the team to compare it with

The rules ask for ideas you rejected, and those have to be yours. Questions that may help: why not only teach people to write better code? Why not only move checks to cleaner hours?
