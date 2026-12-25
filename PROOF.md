# Proof

What was checked on every page, how, and which other versions lost. Made on December 24, 2026, by Claude, on one Mac.

**Tried** means the other version was built and looked at. **Considered** means it was only thought about. Where something wasn't tested, it says so.

You can repeat most of it:

- `npm run check` runs every test in Chrome, Safari's engine and Firefox's engine.
- `node tools/measure.mjs 3000` measures speed, smoothness and contrast on the finished site.

## The whole site

### Pictures of every page

| Wide window, 1440 by 900                                         | Phone-sized window, 390 by 844                                 |
| ---------------------------------------------------------------- | -------------------------------------------------------------- |
| ![First page, nine parts](docs/pictures/proof/first-desktop.jpg) | ![First page, nine parts](docs/pictures/proof/first-phone.jpg) |
| ![All the other pages](docs/pictures/proof/pages-desktop.jpg)    | ![All the other pages](docs/pictures/proof/pages-phone.jpg)    |

### Speed and smoothness

Measured with `tools/measure.mjs` on the finished site. The phone was pretended: 1.6 Mbit a second, 150 ms away, and a processor four times slower than this Mac's.

| Page        | Main words after | Jumps while loading (under 0.1 is good) | Downloaded |
| ----------- | ---------------- | --------------------------------------- | ---------- |
| First page  | 0.78 s           | 0.001                                   | 286 KB     |
| Repeats     | 0.76 s           | 0.001                                   | 324 KB     |
| Scan        | 0.76 s           | 0.000                                   | 304 KB     |
| Clean hours | 0.77 s           | 0.089                                   | 272 KB     |
| At home     | 0.76 s           | 0.000                                   | 246 KB     |
| Learn       | 0.76 s           | 0.018                                   | 244 KB     |
| Demo        | 0.76 s           | 0.001                                   | 257 KB     |
| Clubs       | 0.77 s           | 0.015                                   | 245 KB     |
| How we know | 0.75 s           | 0.004                                   | 255 KB     |
| About       | 0.75 s           | 0.037                                   | 238 KB     |
| Privacy     | 0.75 s           | 0.000                                   | 238 KB     |

Scrolling down the first page drew 999 pictures. The middle one took 16.7 ms, which is 60 a second. 99 of 100 took less than 16.8 ms, and one took longer than 25 ms.

**Other versions.** _Tried:_ 3D objects with Three.js, which was heavier and slowed down between parts. _Tried:_ photographed 3D models, which were quick but looked cheap to the owner. The lights are one drawing command, so they are both quick and new.

### Can every word be read?

The script pictures each page without its words, and compares every pixel behind a word with that word's color. 4.5 to 1 is the usual limit.

| Where                                  | Lines of words | With even one pixel under 4.5 to 1  |
| -------------------------------------- | -------------- | ----------------------------------- |
| First page at rest, 1440 wide          | 116            | 0                                   |
| First page at rest, 390 wide           | 123            | 0                                   |
| First page while lights fly, 1440 wide | 118            | 3, for a moment                     |
| First page while lights fly, 390 wide  | 124            | 5, for a moment                     |
| The other ten pages, both widths       | 1,275          | 1, the glow of a light, since moved |

**Other versions.** _Tried:_ dark patches behind words. The owner called that see-through and didn't like it. _Tried:_ lights behind words but dimmer, which left some words under the limit. Now lights keep away from words.

### Details that are the same everywhere

| Detail                       | What was checked, and the evidence                                                                                                                                                                                            | Two others, and why this one                                                                                                                                 |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Font**                     | Geist and Geist Mono come from our own site. Pictures above                                                                                                                                                                   | _Tried_ Tilt Warp and heavy Archivo. The owner found one hard to read and the other unprofessional                                                           |
| **Sizes**                    | Smallest text is 12 px code on a phone and 14 px in labels. Sentences are 17 px or more. Read by a script from all pages                                                                                                      | _Tried_ smaller notes, which were hard to read. _Considered_ bigger headlines, which push the project box out of small windows                               |
| **Colors**                   | Two grounds, grays, orange for waste and green for saved. A test fails if another color gets in (`palette.test`)                                                                                                              | _Tried_ night purple to peach, and green with brick. The owner found the first cheap and the second jarring                                                  |
| **Buttons**                  | Rest, pointing, pressed and focus were pictured on dark and light, in Chrome and Safari's engine. A test checks that the rim turns towards the mouse                                                                          | _Tried_ a white button with a colored rim, where nobody saw the rim, and a rim that glows all the time, which took attention from words                      |
| **Menu**                     | Every item goes where it says, one item is marked, and focus comes back after closing (`first.spec`). It leaves while you scroll down                                                                                         | _Tried_ a menu that always stays, which covered words, and a small round button that stays on phones too, which covered the ends of lines                    |
| **Links and lists**          | Underlined and at least 44 px tall on a phone. Measured on all pages                                                                                                                                                          | _Considered_ plain colored words, which look like highlights. _Considered_ arrows after links, which SPEC forbids                                            |
| **Sound**                    | Off until the bell is pressed. A test presses it. Ticks as lights land, and one low note when the gate closes                                                                                                                 | _Tried_ a wooden rattle, which had to do with the old coaster. _Considered_ music, which nobody asked for                                                    |
| **Changing pages**           | The lights fly on to the next page's picture. Seen in frames, and a test leaves in the middle of a flight                                                                                                                     | _Tried_ a sudden change, which the owner didn't like. _Considered_ a fade, which hides the best part                                                         |
| **Halfway through a scroll** | The lights start when the next part is a third into the window. Stopping changes nothing. Turning round plays the flight backwards. Seen in frames                                                                            | _Tried_ lights tied to the scrollbar, which looked stuck when you stopped, and a flight that began after 0.9 s of rest, which was the glitch the owner found |
| **Loading**                  | Words and boxes are there before the lights. A test opens the first page without any code and finds it whole                                                                                                                  | _Tried_ an opening that had to finish first. _Considered_ a spinner, which tells you nothing                                                                 |
| **Errors**                   | No internet, wrong name, private project, GitHub's limit, a silent server and a page that is gone each say what to do next (`repeats.spec`, `scan.spec`, `tools.spec`)                                                        | _Considered_ one message for all of them, and a small pop-up. Neither tells you what to do                                                                   |
| **Keyboard**                 | Every page is tested for focus that hides under the menu. A script pictured 317 controls on 12 pages before and after focus, and each one got a clear mark. The gate, the ring, the dial and the circles work with arrow keys | _Considered_ Tab through all 41 circles, which takes forever, and leaving them out. The circles are one stop                                                 |
| **Less motion**              | Every picture stands still and finished. A test waits and compares                                                                                                                                                            | _Considered_ slower flights, which are still motion. And no pictures at all, which would lose the data                                                       |
| **No graphics chip**         | The same lights are drawn once with an ordinary pen (`pages.spec`)                                                                                                                                                            | _Considered_ a message, and one picture for all parts. Both tell you less                                                                                    |
| **Accessibility rules**      | axe finds nothing serious on any page, in Chrome (`pages.spec`)                                                                                                                                                               | It can't replace a person. Nobody with a screen reader has tried the site                                                                                    |

## The first page

| Part                 | What was checked, and the evidence                                                                     | Two others, and why this one                                                                                                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Headline and box** | Everything fits at 1366 by 625 without scrolling, tested. "Stop testing the same code twice."          | _Tried_ "Stop doing it twice." and "Look", where it wasn't clear what "it" was or what Look did                                                                                                                                   |
| **Molecule**         | Its orange is exactly the 1,076 repeats. Names stand under the balls                                   | [Picture](docs/pictures/proof/opening.jpg). _Tried_ a wave of cloth, a tick mark, a running track, a spiral, a ball of 60 atoms and a carbon atom with electrons. The owner asked for something about carbon, and people know CO₂ |
| **Projects**         | Each circle opens its project, by mouse and by keyboard, tested                                        | [Picture](docs/pictures/proof/four-scenes.jpg). _Tried_ bars, where names had no room, and a globe, which hid half of them                                                                                                        |
| **1 in 13**          | Thirteen balls with the same number of checks. One is all repeats                                      | [Picture](docs/pictures/proof/thirteen-rope-hours.jpg). _Tried_ a planet with rings, flat circles and two towers. The planet looked good and explained nothing                                                                    |
| **Gate**             | The number goes from 1,076 to 0 by hand and by keyboard, tested. The three lines fit on a 320 px phone | _Tried_ flat lanes, a net and a road. In the rope you can follow one project. Phones keep the lanes, because a rope needs more lights                                                                                             |
| **AI reads**         | The answer was really given by the AI on December 24 and saved. Its quotes are checked by a test       | _Tried_ a list of steps. _Considered_ a list of answers. In the file you see which words decided it                                                                                                                               |
| **39 to 6**          | Both runs are linked. The race takes as long as the real ones, and can be skipped, tested              | _Tried_ a sentence. _Considered_ two bars that stand still. In real time you feel the 33 seconds                                                                                                                                  |
| **Ring**             | It turns by hand and by keyboard, tested. Says "Today is flat" when the hours are nearly equal         | [Picture](docs/pictures/proof/thirteen-rope-hours.jpg). _Tried_ bars and a pie. Only the ring has room for the answer in its middle                                                                                               |
| **Give back**        | 1,076 green leaves. Three picks, the rest behind More                                                  | [Picture](docs/pictures/proof/last-picture.jpg). _Tried_ a sprout, a leaf and the old wave. You see at once that it's a tree                                                                                                      |
| **Your name**        | Writes the project you looked up. Long names break into two lines on a phone                           | [Picture](docs/pictures/proof/name.jpg). _Tried_ a question mark, which was small, and a calendar of squares, which looked like real data and wasn't                                                                              |

## The other pages

| Page               | What was checked, and the evidence                                                                                                                                                                                                       | Two others, and why this one                                                                                             |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **Repeats**        | Found on real projects, on a saved answer, with GitHub silent and with nothing repeated, all tested. Pressing twice asks once. A month is only guessed from 7 days or more                                                               | _Tried_ a card with small sentences, and a row of coins. Now the number is the biggest thing                             |
| **Gate writer**    | The visitor's own file lights up, each job gets a stamp, and it says when our code overruled the AI, tested. Pressed twice with the real AI on the made-up sample. Both answers were right for all three jobs. That's a try, not a score | _Tried_ only the list, where quotes had no place. _Considered_ only the changed lines, which don't say why               |
| **Scan**           | Six findings in the sample, a fix becomes a patch, long names don't break the page, tested                                                                                                                                               | _Tried_ a card with buttons. _Considered_ starting with an example report. Dropping a folder is the one thing to do here |
| **Clean hours**    | The answer, the calendar file and the cron line are tested. So is the sum for a year: 1 kWh × 100 g × 365 days is 37 kg                                                                                                                  | _Tried_ a coaster and a wheel. Columns start at zero, so nobody is fooled by a small difference                          |
| **At home**        | Your number stays, silly numbers are refused, tested                                                                                                                                                                                     | _Tried_ appliances on the first page. _Considered_ a table of all hours. Dragging one hour is quicker to understand      |
| **Learn**          | Five lessons, three sentences at most, every source opened. The sea has a ruler, so five inches look like five of twenty                                                                                                                 | _Tried_ cards that all looked the same. _Considered_ articles, which nobody plays with                                   |
| **How we know**    | Eleven numbers, each with its source and what could be wrong                                                                                                                                                                             | _Tried_ one long text. _Considered_ a table. A wall of numbers lets you pick the one you doubt                           |
| **Clubs**          | Two people share a club from start to finish, tested. Without a database it says that clubs aren't open yet                                                                                                                              | _Tried_ stickers as the main picture. _Considered_ a list of scores. We don't rank people                                |
| **Demo**           | Works with the internet off, fits a projector at 1280 by 720, and lights follow the slides, tested                                                                                                                                       | _Tried_ the page itself, scrolled by hand. _Considered_ ordinary slides. Neither works with one key                      |
| **About**          | Names the 804 Hacks CarbonSense team and what AI does. No personal names                                                                                                                                                                 | _Considered_ a long story and a table of tools. Two piles say it faster                                                  |
| **Privacy**        | An empty frame, because that's what we know about you. Every sentence was compared with the code                                                                                                                                         | _Considered_ plain text only, and a lock icon, which everybody uses                                                      |
| **Shared tickets** | Only opens with the owner's words, tested                                                                                                                                                                                                | It's a work page, so it stays plain                                                                                      |
| **Page not found** | Says so, and the box still finds repeats, tested                                                                                                                                                                                         | _Considered_ only a sentence, and a link home. The box gives you something to do                                         |

## The second look

After the first round we started again, as a judge, a first visitor, a phone user and somebody who dislikes the site. This is what that found. All of it is fixed.

| What was wrong                                                                                                                            | How we saw it                                                     | Now                                                                                                |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| On an iPhone with Safari's bars showing, the molecule was as small as a pea                                                               | Pictures at 390 by 664 instead of 390 by 844                      | The opening is taller, and the molecule is about four times as wide                                |
| On the smallest phones, circles and hours lay on top of words                                                                             | Pictures at 360 by 660 and 320 by 568                             | A test compares the boxes at five sizes                                                            |
| On a phone held sideways, the gate had no room and its code covered the number                                                            | Pictures at 844 by 390 and 667 by 375                             | The number stands beside the headline, and the same test covers both sizes                         |
| The two hours of the time bar ran into each other                                                                                         | Moving both handles close together                                | They are one sentence above the bar                                                                |
| Firefox cut off the last letter of a marked line: "npm tes"                                                                               | Pictures of all nine parts in Firefox                             | The whole word shows                                                                               |
| A project's name could stay at 99.7% of its size                                                                                          | A browser test that failed once, and a rounding mistake behind it | It always lands exactly                                                                            |
| In the demo on a sideways phone, the AI's verdicts were below the edge and two hours of the ring were cut                                 | All seven slides at 844x390 and 667x375                           | That slide shows only the three quoted lines with their verdicts, and the ring is a little smaller |
| The 404 in lights ran through its heading on sideways and very small phones, and the hint in the search box was cut off at 320 wide       | Every page at 844x390 and 320x640                                 | The 404 has its own room between the words, at six sizes. The hint fits, and a test measures it    |
| The crab on Clubs had no body, and lines showed through the bear and the bird                                                             | All eight animals side by side                                    | The body is drawn, and what is in front covers what is behind                                      |
| The light half of each page began 28 px right of the dark half, and more on a big screen                                                  | 2560x1440 and 1440x900                                            | One left edge on every page                                                                        |
| In small, nearly square windows a button covered a headline, a card covered the count, two hours left the window and the tree was missing | Looking at 900x760, 760x780 and 1000x900                          | All four fixed, and a test looks at these sizes on every push                                      |
| On a large tablet held upright, names lay on their circles                                                                                | Looking at 1000x1200 and 1024x1366                                | Every name stands under its circle                                                                 |
| With a phone on its side, the menu covered the slides of the talk                                                                         | All seven slides at 844x390                                       | One low bar, and no menu over the words. The slide with the AI still needs a scroll                |
| The sample check had a job name GitHub would refuse                                                                                       | Reading it like somebody who knows GitHub                         | It is renamed, and the AI read it again                                                            |
| On a phone, the slider of At home stood far below the lights it moves                                                                     | Dragging it at 390x844 and watching the top row                   | The slider stands right above its lights, and the answer comes before both                         |
| On a phone, headlines on About and Learn stood far from their own words                                                                   | Walking down each page at 390x844                                 | The empty rows are gone                                                                            |
| In the scanner, each fix meant a trip back to the list                                                                                    | Accepting four fixes in a row                                     | A button goes to the next one and says how many are left                                           |
| In the clubs, nobody could see which color and animal were chosen                                                                         | Looking at the page as somebody who makes a club                  | A white ring stands around the chosen one                                                          |
| The hours of the ring stood alone in the dark before their lights came                                                                    | Frames of the flight                                              | They come up as their lights land                                                                  |
| In the demo, the hours stood a little beside the ring                                                                                     | Pictures of all seven slides at 1280 by 720                       | They share one middle                                                                              |

## What we couldn't test

- A real phone, a real Windows computer, and Safari itself. Only its engine ran.
- An ordinary or old laptop. The slow phone was pretended on a fast Mac.
- A person who uses a screen reader.
- Anybody who hasn't seen the site before. No outside person has used it. That's the most important gap, and only people can close it.
- How often the AI is right. It read one made-up file twice. The test with 24 checks is ready and waits for the owner.
