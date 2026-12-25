# The problem, in one page

This is a draft to argue with. The team writes its own entry in its own words, and should check every number here first.

**In one sentence:** when a change to a project has passed its checks and gets merged, a computer checks the very same files again, and nobody notices.

## Who has it

Projects on GitHub with automatic checks where changes go in through pull requests, big and small. School projects hardly have it, as you can see below. The people who pay for it are the ones who wait for the check, and whoever buys the electricity.

## How big is it

- **1 in 13.** We read 40,733 finished runs of 44 of the most-starred projects on GitHub on December 23, 2026. 14,303 of them checked code. 1,076 of those ran again after the same check had passed on the same files, letter for letter. One busy project, ultraworkers/claw-code, made 424 of them. Without it the count is 1 in 21.
- **Small projects: 1 in 13 too.** On December 25 we counted the same way in 2,121 projects with 1 to 20 stars, picked by the day they were made in 2026. 750 of them had checks we could compare. 6,870 of their 86,237 checks were repeats. 424 of the 750 had none. (`node tools/small.mjs`)
  - Five projects made 965 of the repeats. Without them it's 1 in 14.
  - A first count on the same day said 1 in 7: 3,692 of 24,369 checks at 177 projects. It took the projects that had changed last, and busy ones are in such a list more often. So we counted again, and don't use that number.
  - We looked closer at 45 projects of that first count, picked by chance, and the newest 500 runs of each. 769 of their 1,071 repeats came after a pull request, and 28 ended differently. For 124 of the merges we asked if the first check had seen the same files, and in 118 the change already had all of main in it. In the other 6 it was one to three changes behind.
- **School projects hardly have it.** We also counted 108 school, student and hackathon projects. 12 of them had checks we could compare. 6 of their 893 checks were repeats, so 1 in 149. We first took that as the answer for all small projects, and that was wrong. (`node tools/students.mjs`)
- **We first said 1 in 12.** Our rule compared files, but didn't ask whether the first check had ended when the second one started. In those cases nobody knew the answer yet, so they weren't repeats. On December 24 we fixed the rule and counted again.
- **Two programs give the same count.** On December 25 Claude wrote a second counter in Python that shares no code with the site and compares every check with every other one. On the newest 500 runs of 12 of the projects, both found the same 81 repeats in 1,638 checks. For 16 of those, picked by chance, we also asked GitHub for the files of both runs, and they were the same. The rate is lower than 1 in 13 here: ultraworkers/claw-code isn’t among the 12, and these are newer days. Try it yourself: `python3 tools/recount.py twbs/bootstrap`
- **Did both runs really see the same files?** GitHub tests a pull request mixed with the newest main branch. We looked at 240 of the merges, picked at random. In 239 the change already had all of main in it, so the files were the same.
- **1,033 of the 1,076 came with a merge.** The change had just passed. In the middle case, the second run came 5 minutes after the first.
- **Only 8 of the 1,076 ended differently.** So the other 1,068 told nobody anything new.
- **One run is small, all of them aren't.** Researchers measured the checks of 396 Java projects on one computer: 10 Wh for an average run, 0.8 Wh for the one in the middle, and 22 kWh for an average project with all its runs. [Perez and others, 2024](https://arxiv.org/html/2410.15816v2)

- **All of GitHub.** Researchers estimate 457 tonnes of CO₂ for the checks of all public projects in 2024. It could be anything from 151 to 995, because GitHub doesn't say where its computers stand. [Saavedra and others, 2025](https://arxiv.org/html/2510.26413v2) That's like 99 [typical cars](https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle) for a year, so it isn't huge. Nobody has counted how much of it is repeats, and we can't work it out from our 44 projects.

You can count it yourself: `node tools/repeats.mjs an-empty-folder`. The result is in `data/repeats.json`.

## Why it still happens

- GitHub starts a check for the change, and another one for the main branch. The two don't know about each other.
- Nobody sees it. A repeat looks like any other green mark.
- The usual advice is to write rules by hand, such as "don't run this when only a text file changed". People have to know the rule, write it, and keep it right.
- Skipping the wrong check is scary. So people leave it.

## Who else works on it

A good judge will ask this, so here is what we found on December 24, 2026.

- **[skip-duplicate-actions](https://github.com/fkirc/skip-duplicate-actions)** is a free tool from 2020. It compares files the way our gate does, and can do more than ours. The idea of skipping a repeat isn't new, and we shouldn't say it is.
- **Hardly anybody uses it.** We looked through all 1,010 workflow files of our 44 projects. One has the tool, langgenius/dify, and there the part that skips a finished repeat is switched off. You can look yourself with `node tools/others.mjs`. It only sees a project's own workflow files, so a tool hidden deeper would be missed.
- **[Eco CI](https://green-coding.io/products/eco-ci)** estimates the energy of a check. It measures, but it doesn't skip anything.
- **Researchers** have written about [wasted checks](https://arxiv.org/html/2410.15816v2) and about [moving them to cleaner hours](https://ar5iv.labs.arxiv.org/html/2310.18718).

What we didn't find anywhere: something that shows a project its own repeats, reads each job to say if it's safe to skip, and then writes the lines. That's the part we made. We may have missed one.

## What we built

1. **A finder.** Type a public project, and see its repeats in a few seconds.
2. **A gate.** Three lines in front of a check. It compares git's own number for all the files with the earlier runs that passed. Same number: skip. Anything unclear: run.
3. **`carbonsense once`.** The same idea for a slow command on your own computer.

## Where the AI is, and why it has to be there

One step: **is this job safe to skip?** A job called "test" can also post to a chat. A job called "release" can be nothing but a test. Names lie, and thousands of projects write their checks in thousands of ways. We tried: our plain rules read 568 real jobs from 40 of those projects and couldn't decide 474 of them (`node tools/reads.mjs`). Small projects are easier: in the 122 check files where their repeats came from, the rules decided 101 of 314 jobs. A language model can read a file it has never seen. We still have to score ours, which needs the owner's key.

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
- Our counts cover 794 projects with checks. The rest of GitHub may be different.
- We count runs, not electricity. GitHub doesn't say how much each run uses or where its computers stand.
- Runs for pull requests aren't counted as repeats, because GitHub mixes them with the newest main branch.

## How we'd know that it works

The number of repeats in a project, four weeks before and four weeks after it puts in the gate. The finder can count both. So far it was tried in one project, this one: [the check took 39 seconds](https://github.com/APullela/Carbon_Sense/actions/runs/51513728984), and [the next push, with the same files, stopped after 6](https://github.com/APullela/Carbon_Sense/actions/runs/51513877844). Nobody outside the team has tried it yet.

## Two ideas for the team to compare it with

The rules ask for ideas you rejected, and those have to be yours. Questions that may help: why not only teach people to write better code? Why not only move checks to cleaner hours?
