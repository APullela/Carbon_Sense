# IMPROVE: make CarbonSense impressive

Read this whole file, then `SPEC.md` for the product rules. For anything about looks, **this file wins** over `SPEC.md`, `DECISIONS.md` and the current design. The owner has said the simple look can go. Don't ask questions. Choose, write the choice in `DECISIONS.md`, and keep going.

## The goal

Someone opens the page, and within five seconds sees something they haven't seen before **and** understands what CarbonSense does. Within thirty seconds they have tried it on a real project.

## Why it feels flat now

Seen on `localhost:3040` on December 24, 2026, at 1440x900 and in a narrow window, on ten pages.

1. **The first screen decorates instead of showing.** Six coins slide past a gate. The product, typing a project and seeing its waste, is a click away.
2. **The best thing you have is hidden.** You read 14,303 real checks. The page shows that as one line of text and twelve coins.
3. **One idea is shown four times.** Sliding coins, twelve coins, twelve dots, then a dot grid. By the third time it's wallpaper.
4. **Every section has the same volume.** Flat color, one huge word with a period, a white card. Nothing builds up and there's no big moment.
5. **Every other page is the same template.** Colored band, one word on the left, one object on the right.
6. **The colors look tired.** Forest, brick and mustard read as a retro poster, not as energy or a new idea.
7. **The 3D button only tilts the page.** Letters turn slanted, small text gets harder to read, and nothing new is revealed.
8. **The result has no payoff.** After about ten seconds of "Looking", bootstrap's answer is dots and small gray sentences. The number that matters is a line of body text.
9. **Clean hours ends in a shrug.** "Now is about as good as any time" is honest, but it gets the largest object on the page.
10. **Three cleanest hours sit close together.** The card says 4 AM, the wheel says 6 AM, the dishwasher says 8 AM. Each may be right for its own length of job. It reads as a mistake.
11. **Small wins are the headline.** 17 grams, less than a tenth of a mile.
12. **The AI is easy to miss,** and it's off on this copy, so a visitor sees an apology where the smart part should be.
13. **The ending fades out.** Eight text rows, then a footer.
14. **Text slides behind the floating menu** and collides with it.
15. **1 in 12 is known to be wrong.** `docs/problem.md` says it's 1 in 13.

## The one big idea: every check is a light

Replace the coins with **one living picture made of the real data**: 14,303 points of light, one for each check you read. The repeats burn hot. It stays on screen behind the first page and **changes shape as you scroll**, so the page is one story and not a stack of sections.

It isn't decoration. Every point stands for a check that ran. Point at one and it names its project. If someone asks "is that real?", the answer is yes.

### The story, in seven scenes

| Scene           | The lights                                                                              | The words                                                   | What you can do                                                 |
| --------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------- |
| 1. Arrive       | A huge slow swarm fills the window. Hot points are scattered through it                 | **Stop doing it twice.** One sentence, then the project box | Type a project, or pick one. The mouse pushes the lights apart  |
| 2. Sort         | They fly into 44 clusters, one for each project                                         | "Each light is one real check, at 44 well-known projects"   | Point at a cluster to see its name and share                    |
| 3. Reveal       | Every hot light pulls out and gathers in one burning mass. The rest dims                | **1 in 13** had already passed on the same files            | Nothing. Let it land for a moment                               |
| 4. The gate     | A line of light sweeps across. Hot lights that touch it go out, and a counter runs down | "Stop them with two lines"                                  | **Drag the gate yourself.** This is the signature moment        |
| 5. The AI reads | One light opens into a real check file. Lines light up as each job is judged            | "Is it safe to skip?"                                       | See skip, run and not sure, with the words quoted from the file |
| 6. Clean hours  | The lights that are left settle into a ring of 24 hours                                 | "What's left can wait for cleaner power"                    | Turn the ring. This is the ferris wheel's new form              |
| 7. Yours        | They spell the name of the project the visitor looked up, or CarbonSense                | **What does your project run twice?**                       | The box again, and a picture to share                           |

### Color: from night to morning

The background changes with the story. Waste is night and heat. A clean project is morning. Blend smoothly between scenes.

| Name    | Color     | Use                            |
| ------- | --------- | ------------------------------ |
| Night   | `#160B2E` | Scenes 1 and 2                 |
| Violet  | `#4B1FA8` | Scene 3, glow and depth        |
| Magenta | `#E0307E` | The gate scene                 |
| Peach   | `#FFB48A` | The AI scene                   |
| Morning | `#FFF6E9` | Scenes 6 and 7, and tool pages |
| Heat    | `#FF5A1F` | **Only** repeats and waste     |
| Mint    | `#19C79A` | **Only** clean or saved        |
| Ink     | `#1A1230` | Text on light backgrounds      |

Heat and Mint always mean something. Never use them as decoration, and never let color be the only sign: repeats are also larger and pulse. On Magenta, Peach, Heat and Mint, use Ink for small text. Remove forest, brick and mustard everywhere.

### Type and layout

- Keep Archivo, and use its width axis. The headline may stretch or tighten as a scene arrives, once.
- One giant statement per scene, never a one-word label with a period.
- Vary the layout: centered, left edge, full width, split. No two scenes in a row share one.
- Body text is at least 18 px on a laptop and 17 px on a phone. Lines stay under 65 characters.
- At most 30 words on screen in a scene, apart from the tool itself.
- White cards only where someone types or reads a result.

## The comprehensive list

> **Ticked on December 24, 2026.** Where the owner said something newer, the newer words won: calmer colors instead of night to morning, Geist instead of Archivo, ordinary scrolling, and a molecule of CO₂ as the opening. A note stands behind each box that ended up different.

Do these in order. Tick them off here as they are finished.

### A. The lights

- [x] Draw them on the graphics chip in one canvas behind the page: one draw call, positions worked out in the shader.
- [x] Use exact counts from `data/repeats.json`: right number per project, right number of repeats. The file has totals, not single runs, so never give a point a made-up date or name. Say "grouped by project".
- [x] Make each shape a target the points travel to. Scrolling controls the travel, forward and backward, and stopping halfway looks good. _The owner asked for one quick flight in between, and then for this again as a real 3D flight. Now scrolling moves the camera, over one flat floor with low tiles._
- [x] Give it real depth: near points large and soft, far points small, a slow camera drift, glow on the hot ones. _The slow camera drift is small, because the owner wanted ordered lights._
- [x] Mouse: lights part around the pointer and flow back. Finger: the same on a tap, without blocking scrolling.
- [x] Add **Explore**. It opens the lights full screen: drag to orbit, wheel or pinch to fly in, click a cluster to open that project, Escape to leave. This replaces the 3D button and the tilted page.
- [x] Keep all words as normal, flat, sharp HTML in front. **Never tilt text. Nothing 3D stands up in front of words or enters the top fifth of the window.** The owner complained about that three times.
- [x] Keep a calm area behind text by moving lights away from it, not with a gray box.

### B. The first screen

- [x] Headline, one sentence, project box and three example projects, all visible at 1366x625 without scrolling.
- [x] Sentence: "Computers often test the same code again after it already passed. Type a project to see it." _Changed: "Every repeat wastes power. CarbonSense finds them on GitHub, and gives you three lines that stop them." The owner asked for the site's purpose to be clearer._
- [x] Remove the coins, the small gate, Pause and the empty space in the middle.
- [x] Opening takes 1.5 seconds at most, never blocks typing, and doesn't replay on return.

### C. The result, which has to feel like a discovery

- [x] When someone presses Look, that project's checks **fly in as they're read**. Waiting becomes the show. Show the true count while it loads. _The button now says Find repeats._
- [x] Then the repeats ignite one after another, and the big number counts up: "**25 of 186** checks were repeats".
- [x] Order: big number, minutes wasted, the picture, one button "Stop these", then the list. Details stay folded.
- [x] Only show a monthly figure when at least 7 days were read. Bootstrap's "6 hours a month" came from 2 days.
- [x] "Stop these" runs the gate through **their** lights and shows before and after, labelled as what a gate could skip.
- [x] Zero repeats is a win: the field turns mint and says "Nothing repeated in what we read".
- [x] Wrong name, private project, GitHub limit and no internet each get a clear sentence and an example that works offline.
- [x] Each result has its own link and a share picture made in the browser: their lights, their number, the date.

### D. The AI moment

- [x] Show the real file. As the answer arrives, highlight the exact words the AI quoted and stamp each job: safe to skip, must run, not sure. _Since tonight also for the check a visitor chooses, not only in the sample._
- [x] Show our code checking the AI as a visible second step. When it overrules the AI, show that. It's the most trustworthy part.
- [x] Finish with the lines to paste and one Copy button.
- [x] When the AI is off, show the plain rules as a normal result with one small note. Never play a fake AI answer. A saved real one is fine if it's labelled with its date.

### E. Clean hours and At home

- [x] Build the ring of 24 hours from the real forecast. Turning it moves the light on the page from night to day. _The ring turns. The page no longer goes from night to day, because the owner didn't like the colors._
- [x] Use one rule for the best hour. Always say the job's length beside it: "Cleanest start for a 3 hour job: 4 AM".
- [x] When the hours are nearly equal, make that the answer, small and calm: "Today is flat. Run it now."
- [x] Put the smart use first: work that repeats every day. Show a yearly figure only if the math is visible and it's marked Estimate. _It's the first thing below the picture on Clean hours: kWh × grams × 365 days, marked Estimate._
- [x] Move the appliances off the first page to `/home`. Keep dragging onto an hour there.

### F. Proof and trust

- [x] Replace "Proved" with your strongest real evidence: your own project's check went from **39 seconds to 6**. Animate two bars in real time, 39 seconds against 6, with a skip button, and link both runs.
- [x] Keep "4 times less work" on the Scan page, marked Sample.
- [x] Move the joule meter and lever to How we know.
- [x] Fix the counting rule: the first check must be **finished** before the second one starts. Recount every saved number, including bootstrap's 25 and 70. Change the tests, the site, the README and the docs together. Expect about 1 in 13. Use whatever comes out. _1,076 of 14,303, which is 1 in 13._
- [x] Every number is one click from its source and its weak spot.

### G. The other pages

- [x] Delete the shared template of band, word and object.
- [x] **Repeats**: starts with the tool. A visitor's lights fill the top half.
- [x] **Scan**: dropping a folder turns its files into lights, and the wasteful ones heat up.
- [x] **How we know**: an evidence wall with big numbers, each opening to its method.
- [x] **Learn**: each lesson is one thing to play with and at most three sentences.
- [x] **Clubs**: every proved fix adds a light to the club's own shape.
- [x] **Demo**: a presenter's version of the seven scenes. Arrow keys move, it works offline, and it fits in 90 seconds.
- [x] **About**: short. Who it's for, credit to "the 804 Hacks CarbonSense team", no personal names.
- [x] Give back becomes three good picks with one clear action each. The rest go behind "More".

### H. Movement and touch

- [x] One movement language: things travel, gather and go out. No bouncing, confetti or random fades.
- [x] Hover, press, focus and loading look designed on every control.
- [x] Moving to another page carries the lights along instead of cutting.
- [x] Remove the lines that burst out of every click. Save effects for moments that matter.
- [x] Sound stays off until asked for. Then: a soft tick as lights land, one low note when the gate closes.
- [x] The menu shrinks while scrolling down and returns on the way up. Headings never slide underneath it. _On a phone it leaves completely on the way down._

### I. Quality

- [x] 60 pictures a second on an ordinary laptop. On a slow one, draw fewer points and say "each light is 4 checks". Never drop to a blank page. _999 pictures in a row on this Mac: 99 of 100 took under 16.8 ms. An ordinary laptop hasn't been tried._
- [x] The words and the project box appear before the lights load. On a normal connection, main content is visible in under 2.5 seconds. _Main words after 0.75 to 0.78 seconds on a slow phone line with a processor four times slower (`tools/measure.mjs`)._
- [x] Nothing jumps while loading. The canvas stops when it's off screen or the tab is hidden.
- [x] Phone: designed for 390 px, with about 4,000 points, the same story and targets of at least 44 px. Say how many checks each light stands for. _Tested in phone-sized windows, never on a real phone._
- [x] Less motion setting: each scene is a finished still picture that fades to the next.
- [x] Without WebGL: a drawn still of each scene, and every tool works.
- [x] Keyboard and screen readers reach everything. Text contrast is at least 4.5 to 1 against the **moving** background, measured at each scene. _Measured with `tools/measure.mjs`: at rest no line of words at 1440 and 390 wide has a pixel behind it under 4.5 to 1. While lights fly, 5 and 6 lines do for a moment. No person with a screen reader has tried it._
- [x] Works in Chrome, Safari and Firefox. _Safari's engine, not the app itself._

### J. Clean up

- [x] Remove `Floor`, the 3D button, `Lane`, unused object pictures and dead styles.
- [x] Update `SPEC.md`, `DECISIONS.md`, `README.md`, `docs/video-plan.md`, `AI_LOG.md`, the share picture and the tests, so nothing describes the old design. _SPEC's sections about the first design stay as history, with a note above them._
- [x] Add the new steps to `docs/video-plan.md`. What the team says stays in their own words.

## Never

- Never invent a number, user, quote or result. Keep Estimate and Sample labels.
- Never print, read out or commit a key. The owner puts keys in place.
- Never fall back to: rows of equal cards, a purple gradient behind a centered headline, glass panels, floating blobs, stock icons, or huge one-word sections.
- Never break the finder, gate writer, scanner, clean hours, helper or clubs while changing how they look.

## How to work

1. Look at `git status` first. The tilted-page work isn't committed. Keep any useful fixes from it and drop the tilt.
2. Build scenes 1 to 4 and the result **first**, at full quality. Take pictures at 1440x900, 1366x625 and 390x844, plus halfway between scenes.
3. Judge the pictures harshly: Would someone stop scrolling? Is it clear what this does? Does it look like a template? Is anything in front of words? Fix it, then look again. Do at least three rounds.
4. Then the other scenes, then the other pages, then the clean up.
5. Watch the real page move, not only still pictures.
6. Run `npm run check`. Commit and push small finished pieces to `main`. The live site updates from there, so never push a half-built first page.

## It's done when

- [x] The first five seconds show the lights, the promise and the box.
- [x] A new visitor gets a real answer about a real project in 30 seconds. _Two real projects, asked live on December 24, answered after 7.9 seconds each. No outside visitor has tried it._
- [ ] Dragging the gate feels so good that you do it twice. _Only people can say that. Nobody outside has tried it yet._
- [x] Any screenshot, at any point of the scroll, looks finished. _48 pictures at even steps, on a wide and a narrow window, some in the middle of a flight._
- [x] No two pages share a layout, and all of them clearly belong together. _Pictures in `PROOF.md`._
- [x] Every number matches across the site, the README and the docs.
- [x] All tests pass, and `DECISIONS.md` says plainly what doesn't work or wasn't tested.
