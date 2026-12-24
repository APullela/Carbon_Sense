# CarbonSense

**Find the waste in your code. Fix it. Prove it. Then run what's left when Virginia's power is cleanest.**

![The first thing you see: the words Your code has a meter next to a big copper electric meter with a lever. Around them a land of six-sided carbon columns and diamonds, a ferris wheel and a roller coaster.](docs/pictures/start.jpg)

Computers use electricity for work nobody needed: loops that never rest, pages that ask the web the same question all day, tests that run everything for one typo. CarbonSense finds that work, writes a fix, and measures if the fix really saves energy. For heavy work you can't avoid, it finds the hours when the grid makes the least CO₂.

The first page has an electric meter that counts the work the page itself gives your computer. Pull its lever and a wasteful loop makes it race. The coaster beside the road is a chart: high track is dirtier power. Your scrolling drives its trains. The land is made of carbon: a road of graphene, thousands of six-sided columns, and one CO₂ molecule in the air for every 4 grams per kWh.

It is made for Technovation 2027. The idea and the grid API came from a team at 804 Hacks in October 2026.

## What it does

| | |
|---|---|
| **Scan** | Looks for 13 kinds of waste in Python, JavaScript, TypeScript and GitHub Actions files. It runs in your browser, and your code stays on your computer. |
| **Fix** | Shows the exact lines before and after. You decide. |
| **Prove** | Runs your code before and after, 12 times each, and tells you if nothing changed. |
| **Clean hours** | Finds the best time in the next 24 hours for a heavy job. |

![The scanner's list of findings in the sample project. The project's name glows red, because it still wastes work.](docs/pictures/scan.jpg)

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

## What we can't promise

- **The grid numbers are estimates.** Our API says itself that they aren't real readings yet. Every number on the site has a label that says what it is.
- **The differences between hours are small right now**, often under 5%. When now is about as good as any time, the site says so.
- **The scanner found 30 of 30 wasteful examples and fell for 0 of 30 traps**, but we wrote those examples ourselves. Your project will be harder.
- **Many fixes make no real difference.** We measured three fixes in our sample project. One saved about 75% of the energy. Two made no real difference, and we show those too.
- **Energy is measured on Macs.** On other computers we count processor time and call the energy an estimate.

## For people who want to look inside

| Folder | What's in it |
|---|---|
| `apps/web` | The website, made with Next.js and Three.js |
| `packages/scan` | The scanner and its rules |
| `packages/energy` | The math that decides "Proved" or "No real difference" |
| `packages/grid` | Grid numbers, labels and the best-time finder |
| `packages/helper` | The program that measures on your own computer |
| `sample/lemonade` | A small project full of waste, to try things on |
| `docs/explain` | [Every part explained in plain words](docs/explain/README.md) |

Run every test with `npm run check`. It takes about three minutes, and needs Google Chrome and Playwright's browsers (`npx playwright install webkit firefox`).

[DECISIONS.md](DECISIONS.md) says why things are the way they are. [AI_LOG.md](AI_LOG.md) says what AI made and how it was checked. [SPEC.md](SPEC.md) is the plan it was built from.

## Safety

The helper only listens on your own computer, shows every command before it runs, and refuses commands that say `sudo`. Clubs have no names, emails or passwords. There are no ads and no tracking. If you find a safety problem, please open an issue, and leave private details out of it.
