# CarbonSense

**When people change code, computers test it. Then they test the very same files again. CarbonSense finds those repeats, stops them, and runs what's left when Virginia's power is cleaner.**

![The first page: the words Stop testing the same code twice beside a molecule of CO₂ made of small lights. Its carbon is orange, for the checks that had already passed.](docs/pictures/start.jpg)

## The problem

Somebody changes a project. The checks run and pass. Then the change is merged, nothing in it is different, and a computer runs the same checks again.

We counted it on December 23, 2026, in 44 of the most-starred projects on GitHub. Of 14,303 code checks, 1,076 ran again on files that had already passed. That's **1 in 13**. Only 8 of those ended differently the second time. One project made 424 of the repeats, and without it the count is 1 in 21. On December 25 we counted 750 small projects the same way, and there it was 1 in 13 too. [How we counted](docs/problem.md)

## What already exists

Skipping a repeat isn't a new idea. [skip-duplicate-actions](https://github.com/fkirc/skip-duplicate-actions) has been free since 2020. We looked through all 1,010 workflow files of the same 44 projects: one has it, with that part switched off. So CarbonSense does the parts before it. It shows you your repeats, reads each job to say if it's safe to skip, and writes the lines. [What else we found](docs/problem.md#who-else-works-on-it)

## What it does

|                      |                                                                                                                                                                                                                 |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Find**             | Type a public project and see its repeats, one light for each check.                                                                                                                                            |
| **Stop**             | A gate for GitHub Actions. If the check already passed on exactly these files, it's skipped. If anything is unclear, it runs.                                                                                   |
| **AI, for one step** | Is this job safe to skip, or does it also send or publish something? Our plain rules couldn't decide 474 of 568 real jobs, so a language model reads the file. Our code checks its answer and writes the lines. |
| **Lighten**          | For the work that's left: a scanner for 13 kinds of waste, and a measured before and after. It says so when nothing changed.                                                                                    |
| **Wait**             | The best time in the next 24 hours for a heavy job.                                                                                                                                                             |

![The checks of one project as small lights in a pile. The repeats among them are orange.](docs/pictures/repeats.jpg)

### Put the gate in front of your own check

```yaml
- uses: actions/checkout@v6
- uses: APullela/Carbon_Sense/gate@main
  id: gate
- if: steps.gate.outputs.needed == 'true'
  run: npm test
```

[This project's own check](.github/workflows/check.yml) uses it too. You can see [every run](https://github.com/APullela/Carbon_Sense/actions).

## The first page

It's drawn with 14,303 lights, one for each check we read. They start as a molecule of CO₂ whose carbon is the repeats. Everything lies on one flat floor. As you scroll, it tilts back, what you have read disappears above, and the lights rise from the floor and fly past you in 3D, into the next picture: one circle for each project, thirteen discs of which one is all repeats, a rope with a gate you drag yourself, the next 24 hours, and a tree. Orange is a repeat, green is saved or clean. Phones draw every fourth light. [How it's made](docs/explain/1-the-first-page.md)

It is made for Technovation 2027. The idea and the grid API come from the 804 Hacks CarbonSense team, October 2026, and are used with their yes.

## Try it on your computer

You need [Node.js](https://nodejs.org) 22.18 or newer. Type these one at a time in the terminal.

1. Copy the project onto your computer:
   ```
   git clone https://github.com/APullela/Carbon_Sense.git
   ```
2. Go into its folder:
   ```
   cd Carbon_Sense
   ```
3. Get the pieces it needs. This takes about a minute:
   ```
   npm install
   ```
4. Open the site:
   ```
   npm run dev
   ```

Then open the address it prints, `http://localhost:3040`.

### Measure a fix in one of your own projects

This opens the scanner for a folder on your computer. Change the last part to where your project is:

```
npm run helper -- ../my-project
```

### Wait for clean power

This waits for the cleanest three hours before 8 AM, then runs the command after the last two dashes:

```
npm run helper -- run --in ~/my-project --by 8am --for 3h -- npm run build
```

Change `~/my-project` to your project's folder. If now is about as good, it starts right away.

### Skip a repeat on your own computer

Put `once` in front of a slow command. It runs the first time, and after that only when something changed:

```
npm run helper -- once --in ../my-project -- npm test
```

It can't see a variable you set in the terminal, most files git ignores, or what a website answers. If your command depends on those, put `--again` before the last two dashes.

## What we can't promise

- **Not every project has this problem.** In 12 school and hackathon projects with checks, 6 of 893 were repeats. In 750 other small projects it was 6,870 of 86,237, or 1 in 13, but 424 of those had none. It shows up where changes go in through pull requests.
- **The AI step hasn't been scored yet.** Without a key the site uses plain rules, which skip less. `npm run ai` scores both.
- **The gate has only run in this project.** We put it into 959 jobs of 1,010 real workflow files on our own computer, and nothing else in those files changed (`node tools/places.mjs`). [actionlint](https://github.com/rhysd/actionlint), which knows GitHub's rules, found no new mistake. We didn't run them.
- **A gate can hide something.** 8 of the 1,076 repeats ended differently. So a pass only counts for seven days, and checks on a timer always run.
- **We count runs, not electricity.** GitHub doesn't say how much each run uses, or where.
- **The grid numbers are estimates.** Our API says itself that they aren't real readings yet. Every number on the site has a label that says what it is.
- **The differences between hours are small right now**, often under 5%. When now is about as good as any time, the site says so.
- **The scanner found 30 of 30 wasteful examples and fell for 0 of 30 traps**, but we wrote those examples ourselves. On 63 school and student projects, 52 of its 117 finds were wrong, many of them in copied libraries. We fixed most causes, and in the last four rounds, on 240 small projects it had never seen, 53 of the 297 finds we read were wrong. [How we tested](docs/scanner-on-real-code.md)
- **Many fixes make no real difference.** We measured three fixes in our sample project. One saved about 75% of the energy. Two made no real difference, and we show those too.
- **Energy is measured on Macs.** On other computers we count processor time and call the energy an estimate.

## For people who want to look inside

| Folder             | What's in it                                                  |
| ------------------ | ------------------------------------------------------------- |
| `apps/web`         | The website, made with Next.js. The lights are our own WebGL  |
| `gate`             | The gate for GitHub Actions, in one file without any packages |
| `packages/repeats` | The rule for what a repeat is, and where a gate can go        |
| `packages/scan`    | The scanner and its rules                                     |
| `packages/energy`  | The math that decides "Proved" or "No real difference"        |
| `packages/grid`    | Grid numbers, labels and the best-time finder                 |
| `packages/helper`  | The program that measures on your own computer                |
| `sample/lemonade`  | A small project full of waste, to try things on               |
| `docs/explain`     | [Every part explained in plain words](docs/explain/README.md) |
| `PROOF.md`         | [What we checked on every page, and what lost](PROOF.md)      |

Run every test with `npm run check`. It takes about three minutes on a fast Mac, and needs Google Chrome and Playwright's browsers (`npx playwright install webkit firefox`).

[DECISIONS.md](DECISIONS.md) says why things are the way they are. [AI_LOG.md](AI_LOG.md) says what AI made and how it was checked. [SPEC.md](SPEC.md) is the plan it was built from.

## Safety

The helper only listens on your own computer, shows every command before it runs, and refuses commands that say `sudo`. Code leaves your computer only when you press a button for the AI step. It sends one file, and not if something in it looks like a password. Clubs have no names, emails or passwords. There are no ads and no tracking. If you find a safety problem, please open an issue, and leave private details out of it.

## License

[MIT](LICENSE). Use the code or the gate in your own project, and keep the license text with it.
