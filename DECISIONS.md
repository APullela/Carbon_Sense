# Decisions

## Features the team gave up, December 29, 2026

The team asked for much shorter code (45,242 lines at the start) and chose what to give up for it. Each piece goes completely, in a commit of its own. This replaces "never remove a feature" for the named pieces only. Where this disagrees with something further down, this counts. `SPEC.md`, `REVIEW.md`, `IMPROVE.md`, `PROOF.md` and older entries keep describing the old pieces, because they are the record.

- **Clubs went first**: the club pages, stickers, the meeting clock and its sheet, shared tickets, the owner's page, the database and the daily tidy-up. The database and the tidy-up served nothing else, so `DATABASE_URL`, `CRON_SECRET` and `OWNER_KEY` do nothing any more. New grid numbers still come once an hour.
- **The helper and the prove tool went second**: the program on your own computer, `once` and `run` in the terminal, the before-and-after measuring, the picture of a proof, and the lesson and quiz question about them. What we measured with it on December 23, 2026 still stands on How we know, with a note that the tool is gone.
- **The code scanner went third**: the page that read code for wasted work, its rules, its three languages, its AI (Ask Claude), its fixes, its sample project and its scores. The AI that reads a job for the gate stays. `ANTHROPIC_API_KEY` and the scanner's part of the Groq key do nothing any more. How we know keeps every number we measured with the scanner as text, with links to the last version that had it (`bbb1c0a`).
- **Late browser tests get a second try, alone.** On battery in low power mode, six browsers at once made a different test late on every run, and each passed by itself. `npm run check` now runs only the failed ones again, one at a time, and shows both results. A test that fails twice still stops the push.
- **A flight of lights that was never pushed** ("one board at a time") was dropped too, because the lights are being given up.

## The logo is an enamel badge, December 29, 2026

The owner asked for the logo as a ReactDrops enamel badge, and said that it disappeared. The big name at the end of the pages was dark glass on a dark floor.

- **At the end of every page except the first: the badge and the name in white.** The badge has the logo's own colors and a gold rim, turns a little, and can be turned by hand. The rim is thicker than the piece's own (3 instead of 1.8), so that the dark badge stands out on the dark floor.
- **In the dock the logo is dark on a white pill, on every page**, with a picture of the badge. A moving one would be too small to see there and would cost every page time.
- **`logo-badge-big.webp` and `logo-badge-small.webp` are pictures of that badge.** They stand there with less motion, and on a site built from GitHub, which doesn't have the moving piece.

## No green, and everything arrives the same way, December 29, 2026

The owner asked why the site randomly turns green, wanted better animations for everything, and asked to fix the whole site. Where this disagrees with something further down, this counts.

- **Green is gone from every page.** It meant “saved or clean”. The same lights fly from picture to picture, so they turned green at some parts and gray again at the next, and nothing there said why. Now orange is a repeat or waste, white is saved or clean, and gray is everything else. The palette test fails if a green comes back. Only a club’s stickers may be green, because a club picks its own color.
- **The tree’s leaves are orange**, because they are the repeats.
- **A change of page is two sheets of color, and the second one says where you are going**, with the word you pressed. It takes about a second.
- **On every page but the first and the demo, titles are uncovered from the left and cards lean up as you scroll to them** (`Arrive.tsx`). Each moves once. It’s the road’s way of moving, on flat pages. Only what lies within half a window below you waits hidden. What has been seen once is never taken away again, and a page works the same if our code doesn’t run. Cards with lights in them stand still, because the lights measure where they lie.
- **No number counts up.** On the way it would show numbers that are wrong.
- **Answers open like a drawer** where the browser can do that. In the others they open at once, as before.
- **With less motion switched on, none of this moves.**
- **Titles on the other pages have one thin dark side**, not two stripes, which made small titles hard to read.
- **“Be the gate” shows five empty places** where there had been an empty area.

## The balls of the first picture are links, December 29, 2026

The owner asked that the atoms on the first part lead to a section, and that it look neater and be easier to read.

- **Each ball leads to a part of the first page.** The left one goes to the projects, the orange one to the repeats, and the right one to the fix. "Carbon atoms" could mean only the orange ball, but one link among three equal balls would look like a mistake.
- **A name now says where its ball leads.** Oxygen and carbon stand small below it. A thin ring around each ball shows that it can be pressed. The talk page keeps the old names, because nothing is pressed there.
- **On phones the names are underlined words**, because three buttons don't fit side by side. On a phone held sideways the dark board is taller, since the balls had been tiny there.

## The lights move again, and the road is smooth, December 29, 2026

The owner wrote that the lights no longer move, that the road looks glitchy, and that things should tilt up until a person can read them well. Where this disagrees with something further down, this counts.

- **The lights fly to the next board again.** When a new board comes into view, its lights leave the board before it and fly down the road in 1.7 seconds, while the orange line uncovers the board. Yesterday we took all flights out, because they broke the pictures. Now the old board keeps its lights, so nothing is torn apart. It happens once for each board, only on the way down, and not when you jump there with the menu.
- **No picture stands still.** A slow wave runs over every board, and its lights rise and shine one after another. The piles, the ring and the last name stood still before. After 45 seconds without anybody doing anything, all of it rests, as before.
- **On the road the wheel and the trackpad are followed by our own code** (`glide.ts`). The browser moved the words first, and we could only lay them on the road again afterwards. That was the trembling. Now one step moves the page, the words, the lights and the road together. This replaces the sentence "nobody's wheel is held back". The page still goes exactly as far as it would by itself, and it never moves without somebody scrolling. A finger, the keys, the scroll bar and boxes with their own scroll bar work as everywhere. The flat page isn't touched.
- **The camera looks down from 39 degrees and not from 30**, on wide windows. Letters are about a third taller for it.
- **Cards and short texts stand up by up to 17 degrees**, not 7. Together with the camera, a card near you is seen at about 56 degrees.
- **A light runs along the dashed edges**, away from you, and the lines of the land flow slowly. Both are only decoration.
- **“Projects on one line” shows every project we read at least 100 checks of as one dot.** Dots only move up to make room, never sideways, so each stands at its true share. A project somebody looks up gets an orange dot, but only from 12 checks on: with fewer, one repeat would move it too far. We say that it shows nothing about how good a project is, and that a new answer covers only the newest checks.
- **The sheet for a club meeting is made by the browser's own print window**, not as a file from us. It follows the chosen 30, 45 or 60 minutes, fits one page of Letter or A4, and has room for guesses before the page shows the real number.
- **The privacy page lists what this browser remembers, and each piece can be forgotten.** A club's key takes a second press, because nobody can bring it back, and “Forget all” leaves clubs alone. The key itself is never shown. A test fails if our code saves something that this list has no words for.
- **Dots behind ribbed glass on the About page** (`Glass.tsx`). One dot in 13 is orange, like 1,076 of the 14,303 checks we looked at. The dots are spread by a fixed rule and stand for no real check. The mouse clears the glass, and a button takes it away for everybody without a mouse. The glass is ReactDrops' `fractal-glass`, so the public code shows a plain blur in its place.
- **On wide windows the 404 of lights stands large beside the words.** It was small above them.

## Find anything, and two projects side by side, December 29, 2026

The owner asked for more features.

- **One box finds every page, every lesson and the projects we read** (`Find.tsx`). It opens with the magnifier in the dock, the key `/`, or Command and K. Any `owner/project` can be typed too, and is then looked up on GitHub as always. Nothing that is typed there is saved or sent before you choose.
- **A year of repeats** (`Wait.tsx`) is on the Repeats page: two sliders, and a calendar of 365 dots. It multiplies what you set by the share of repeats in our count of 44 projects. It says **Estimate**, and that your project can be very different. It counts time and no power, because we don't know those computers.
- **On How we know, a number like “61 of 357” now stands over 357 dots, 61 of them in color.** One dot is always one real thing that we counted. Orange is waste or a mistake, green is a gain, black is neither.
- **Run your first meeting** (`Meeting.tsx`, on Clubs) is a clock with five steps, for 30, 45 or 60 minutes. The minutes are our suggestion, and the page says so. The browser remembers when the meeting began, so the clock goes on while the club is on another page. It works without the database, so it also shows where clubs aren’t open yet. While it runs, the time goes along in a corner of every page but the talk.
- **Which check repeats most?** (`Which.tsx`, on Repeats) takes an answer apart: one row for each check that repeated, at most five, and one dot for each run, the oldest first, so you see when the repeats came. When the newest checks of a project have no repeats, a button shows what we read on an earlier day, with its date. The first project we suggest is now freeCodeCamp, because bootstrap has none just now.
- **Did it get better?** (`Past.tsx`, `lib/past.ts`) keeps one line for each day somebody looks up a project: how many checks, repeats and stopped repeats. Only in that browser, at most eight days, with a button that forgets them. Shares are compared, not counts, because each look reads another number of checks, and less than one percent of difference counts as the same.
- **If everyone did** on At home is a town from above with one dot for each home, in place of a table. The slider stops only at round numbers, and the three examples (40, 900 and 15,000 homes) stay as they were.
- **Be the gate** on Learn is a game with twelve made-up checks. The same dots mean the same files. It has the rule of our real gate: only a pass on the same files is a reason to skip. Nothing is saved or sent.
- **At what hours does it run?** on Repeats uses only the answer that the page already has, so it asks GitHub nothing more. Up to 10 days stand there as dates. A longer time is put together by weekday, and the page says how many days that is. It needs at least 12 checks.
- **The rings on the About page** take the place of the map lines there, so the page still draws only one moving background. The public code has our own still lines instead.
- **48 stickers** on the clubs page shows every sticker a club can have, flying past. It can also pick one by chance. Taking it only sets the sticker at the top; the club is made there with the main button, so nobody makes one by accident. With less motion, the stickers lie still in rows.
- **More to do here** also stands at the end of How we know. The cards get narrower when there are five, so none lies on another one's name.
- **The wipe between pages** now comes with every link inside a page, not only on the first page and in the dock. Its edge is a dashed orange line, like the talk’s and the road’s.
- **What the scanner looks for** (`Looks.tsx`, on Scan code) is a list with one small example for each of the 13 patterns, and a better way that is wiped over it. We wrote the examples, and a test has our own scanner read them all: it must find each wasteful one on the marked line, and nothing in the better ones. A button gives one to the scanner, marked **Sample**. The three about GitHub Actions have no button, because the scanner only speaks up about some of them in bigger projects.
- **Your whole day** (`HomeDay.tsx`) is on the At home page: the six machines on one line of 24 hours, each at its cleanest time. It uses the same rule as the advice above it, so machines that need somebody awake never start at night. The bars of the hours have the same scale as the ring on the first page, so a flat day looks flat. It isn't shown while we only have old grid numbers.
- **Two projects can be sent to somebody**: a button copies the page's address with both names in it. Names that aren't in our count are ignored.
- **Learn ends with a quiz of five questions** (`Quiz.tsx`). It asks only what the lessons above say, so no fact is new. The score isn't saved or sent.
- **Two projects side by side** (`Versus.tsx`) is on the Repeats page. It uses only our saved count in `data/repeats.json`, says when that was, and leaves out projects with fewer than 100 checks, because a share of so few says little. It also says that this is no grade for a project.

## Pieces from ReactDrops on the other pages, December 29, 2026

The owner asked to use a bunch of pieces from reactdrops.dev for the main parts and the backgrounds.

- **Living map lines lie behind every page but the first and the demo** (`Ground.tsx`). They flow slowly, some are orange, and they bend around the mouse. They show no data, and are faint behind words. The first page keeps its road, and the demo stays plain for a room full of people.
- **The club's animal is also an enamel pin** (`Pin.tsx`) in the club's color, on the corner of its board. It sways, and you can turn it.
- **Every page but the first ends with the name in glass** (`Wordmark.tsx`). The first page already ends with the name in lights.
- **The page that isn't there has balls to throw** (`Shapes.tsx`).
- **About ends with five cards that spread like a hand of cards** (`Fan.tsx`), one for each thing to do. The dot pictures on them are painted by our own code. On phones, and for less motion, they are a plain row.
- **The empty box on the privacy page has water that answers the mouse** (`Ripples.tsx`), and small hills stand behind the glass name (`Peaks.tsx`).
- **Titles on every page have the wide letters of the first page**, a bit smaller, because they take more room.
- **All in our own colors.** The pieces come late, after words and lights. They stop when nobody sees them and after 45 seconds of rest. Somebody who asked for less motion or more contrast gets still lines or none, and the name as an outline.
- **Their code isn't in the repo**, for the same reason as the button's: it lies in `src/lab/`, and `src/spare/` has plain stand-ins. See `NEEDS_OWNER.md`.

## The first page looks like the owner's video, evening of December 28, 2026

The owner sent a screen recording of another site of theirs and said that this page should look like it. Where this disagrees with something further down, this counts. That is so for the flat part at the bottom, for words parallel to the page, for the lights that fly from part to part, and for the fonts of the titles.

- **The page opens flat and leans back while you scroll**, within about half a window. Then everything lies on one road: bands, words, cards and boards. Nothing hovers.
- **The colors are ours, not the video's.** Our first version had a blue, a yellow and a pink band, like the video. The owner wrote that these didn't match and asked for the old theme. Now the bands are our cool grays, dark and light by turns, with dashed orange edges. The test that lets no other color slip in has no exception.
- **All pictures made of lights lie on dark boards.** On a light band the orange and green ones couldn't be told apart.
- **A change is a wipe, and nothing flies any more.** The owner wrote that the switching broke and asked for clean background wipes. A new picture is uncovered on its own board by one slanted orange line, in 0.8 seconds. The menu, the list, Flat view and the way to another page wipe the whole window with the color of where you're going, in about 0.8 seconds. People who asked for less motion get no wipe.
- **Every board on the road stays lit.** So the same checks can be seen in two or three pictures at once, one on each board. Before, only one board was lit and the others showed a dim print, and they went dark while you looked at them.
- **Cards and short texts lean up from the road by up to 7 degrees**, titles by 24, because the owner found it hard to read. Tall cards lean less, and all of them lie down further up the road, or they'd cover the words behind them. What has lights exactly under it, such as the names of the projects, stays flat.
- **Titles are one to three words in a very wide font**, Special Gothic Expanded One (free, SIL OFL 1.1). The sentence that was the title before stands beside it. Titles lean up from the road, with thick gray sides.
- **Answers are cards**, white and dark. The slip at the top shows the numbers of our own count.
- **The land beside the road** has the lines of a map, wire models, a list of the parts, and short signs that point at things. All of that needs a wide window. The small numbers at the edge say how much of the page lies behind you, and they are real.
- **"Flat view" at the bottom left** lays the page flat, and the page remembers it. It's there because some people get dizzy, and long texts are easier to read flat.
- **Flat for the same people as before:** less motion, more contrast, forced colors, no graphics chip, and windows lower than 521 pixels. They get the same colors and cards.
- **Words no longer rise under the mouse.** They lie on the ground now.

## The road is back, afternoon of December 28, 2026

The owner asked for the first page to be one long road again, with the shape and depth of a picture they gave us, but in our own colors and clean. Where this disagrees with something further down, this counts.

- **The part you read isn't in 3D at all.** It stands straight at the bottom of the window, as sharp as on any page. The road bends above it. Only what you have scrolled past goes away. In the picture the whole page leans, and our older pages in 3D did that too, but it makes letters hard to read.
- **On a computer about a third of the window belongs to the road ahead, on a tablet a quarter, on a phone a bit less than that** (`--hinge` in `lights.css`). So a section has less room than before, and the molecule and the ring are a bit smaller.
- **The dock hangs over the far end.** Words fade out before they reach it. Nothing had to be covered with a strip of color, so the strip is gone on this page.
- **Words hover over the road, parallel to the page.** Our first two tries pressed them flat with the road, first leaning, then only lower than wide. The owner found both strange. Now a word gets as much smaller in height as in width, and never leans.
- **Each word and card has one soft shadow under it**, so you see that it hovers. The request for the road said no heavy shadows, and the owner's later message asked for shadows, so they are small and lie only below things. The thick front edges of the titles are gone. Cards keep a thin one.
- **Under the mouse a title, the box to type in and the white box of code rise a little.** The large card only gets a deeper shadow. There is no place below it for the mouse, so it would shake at its lower edge.
- **Big things stand on it.** The molecule, the ring and the tree stay upright on a flat round stone and only get smaller. When there's no more room below the dock, they go away. The last word, CarbonSense, has no stone.
- **The road curves up at its far end, like a ramp.** At first it curved the other way, and the owner said it was backwards. Its edges run straight from the bottom and turn upwards below the dock.
- **The large card goes away from its upper edge on**, so the rest of it can still be read.
- **No dark tiles under the pictures on the road.** The road itself is the calm dark ground behind them.
- **Every other stretch is a little lighter**, with a light line and a dark front edge where the next begins. The curbs are two grays, not red and white.
- **The lines of the map are drawn with the road**, so they move along with it. Every third one is orange. They show no data.
- **The lights leave a section later than before**, once it's on its way up. So you see the molecule, the ring and the tree go up the road before their lights fly on. After that only its words are left on it.
- **The page is flat, as it was this morning, with less motion, more contrast, forced colors, without a graphics chip, and in windows lower than 521 pixels.** A phone on its side has no room for a road above the words.
- **One set of numbers for everything** (`road.ts`). The road, the words and the lights use it, and a test compares all three.

## The main button and the dock, afternoon of December 28, 2026

The owner asked for two visual changes, and a little later for a cleaner page, a gentle lean, circles that swirl and a better change between pictures. Where this disagrees with something further down, this counts.

- **The main button of each page is the Chromatic Button from ReactDrops**, with the owner's settings. The code isn't in this repo, because its license doesn't clearly allow that (see `NEEDS_OWNER.md`). It lies in `apps/web/src/lab/`, which git leaves out. A fresh copy of the repo uses a plain still button of our own from `src/spare/`. `Main.tsx` is the only file that knows about it.
- **We installed it in an empty folder first**, read all five files, and then copied them. It brings no packages, asks no other server for anything, and changed no settings or styles of ours. The installer leaves out the license text, so we took the files with it.
- **It's orange, not all colors of the rainbow.** The owner looked at the first version and asked for buttons that match the site. So the color is our orange and stays orange, only the light in it moves, and the grain is off. Its words are dark, which is easy to read on orange without a shade.
- **Only one button on a page has it.** All others are calm dark pills with a thin outline.
- **Its colors rest** when nobody has done anything for 45 seconds, like the lights.
- **Main buttons:** Find repeats (first page, Repeats, the page for wrong addresses, the menu), Choose a folder, or Scan it on a phone (Scan code), Get the calendar file (Clean hours), Make a club (Clubs) and Open the list (the owner's page). Pages without one of their own have Find repeats at the top. Next in the demo stays calm, because it's pressed seven times while somebody talks.
- **Links with this look are still links.** The laboratory's part only listens to buttons, so on a link the colors flow faster while you point at it.
- **The menu is a floating dock.** It has a thin outline, a dark see-through fill and a soft blur, and it keeps its size. A strip in the color of the page (`Veil.tsx`) lies under it and fades out below, so words go out before they reach the dock. This replaces the one solid bar further down.
- **While it loads, the dock shows empty pills in their exact final size**, so nothing jumps.
- **The page in 3D is gone.** The owner found it slanted and dirty. The land beside it is a still picture of thin lines again, now with some orange ones. The dark boxes behind the rope, the tree and the name are gone too. This replaces "One long page in 3D" and most of "One calm film".
- **What you read is flat, and what you have passed leans back a little.** First the owner asked for flat, then for this. A section starts to lean only when its lower edge has left the bottom of the window. It leans around that edge, by 35 degrees at most, and by then it's nearly out of the window. We first tried 46 degrees, and words looked italic. With less motion or high contrast nothing leans.
- **With the Tab key, a section that leans lies flat again** as long as something in it has the focus.
- **The tree sways a little in the wind.** With the 3D page gone it stood completely still, unlike the circles and the rope.
- **Lights change pictures as a rope.** Before, they just flew across. Now the old picture unwinds into three strands that turn around each other, the repeats are the core, and the rope winds up into the new picture. Tails are long only within the rope, because long tails everywhere looked like hair.
- **Circles swirl around the mouse.** Point at one of the 44 projects, and its lights turn around your mouse. They never leave their circle, and they go back when you leave. A finger can't point without pressing, so phones don't have this.
- **Explore looks at the lights from above**, because there is no 3D page to travel along any more.

## One calm film, December 28, 2026

The owner asked for the first page to feel like one calm, expensive film that is controlled by scrolling. We filmed the page as it was first, and work through seven parts, worst first. Where this disagrees with something further down, this counts.

- **Letters are laid down taller than they are, like words painted on a street.** "owner/project" looked squashed and slanted, and so did everything far away, because a page that lies down is seen shorter than it is. So the whole page is 1.24 times as long as it is laid out (`TALL` in `bend.ts`). The camera also looks down more steeply, at 45 degrees instead of 39. Now a letter near the middle of the window is between 0.72 and 1.25 times its real shape, and a test measures that. Words still lie on the page, so lines at the sides still lean a little.
- **The opening stands in the middle**, with the text box close to the center of the window. That is where letters look most like themselves. At the left edge they leaned the most.
- **Six sizes of letters and two weights on the first page.** There were more than twenty sizes. What you type in the box and the example in it have the same letters in the same place.
- **The menu is one solid bar on every page, and it stays.** It was a floating pill that shrank to a round button while you scrolled, and words showed beside and behind it. The bar is dark, has a thin line below it, and grows a little with the window. A bright line marks the part you are in and glides to the next. Only "Find repeats" keeps its rim of light, because it's the one thing to press.
- **The road, the words and the lights go out just below the bar**, so nothing is cut off by it. A place at the far end went out by its distance before. Now it goes out by how close it is to the bar, so it's right in every window.
- **The trip is slower because the page is longer to scroll, and for no other reason.** With a mouse or a trackpad the page moves 0.65 of what it did, with a finger 0.85. Nobody's wheel is held back and nothing scrolls by itself. One pair of functions (`travel.ts`) turns scrolling into travelling and back, and everything that needs a place asks them.
- **A reload and the Back button bring you to where you were.** The page only gets its real length once our code is there, so the browser would put you in the wrong place. The page remembers the part and how far into it you were, in this window only.
- **Each trip of the lights has a path of its own** (`motion.ts`): an arc beside the page, two streams that wind around each other, a low sweep, or an arc over it. The old picture opens in its own order, the lights follow in 13 neat lanes, and the new picture builds up in its own order. Before, they flew around the camera on all sides, and halfway that was a cloud. No two trips in a row are alike. An arc right over the page was tried between the 13 balls and the gate, and the headline tore it into pieces, so it became a low sweep.
- **The bars of our own check don't play by themselves any more.** They emptied and filled again while people were already scrolling on. Now they fill second by second as you scroll there, and empty again when you scroll back. The button that plays the real speed stays.
- **The project circles are flat discs again**, as asked: clear rings, the repeats in the middle, two soft arms so you see them turn. They lie almost on the page, exactly in their rings. Same on Repeats and in Explore. About as much of a disc is orange as there are repeats.
- **Beside the page lies dark land in layers, like a map.** We built three versions (`docs/pictures/proof/beside-versions.jpg`): woven bands, blocks of a circuit board, and this one. The bands were loud, with large orange areas next to the orange repeats. The blocks looked like boxes in a cellar. The land has real depth, because each layer is a sheet of its own. It's black and gray with a thin orange line here and there, dark next to the page, and slow computers get half of the layers. Its mood goes from round hills to long ridges and back, from section to section.
- **Small lights on both edges of the page wake as you come to them.** They are white, so nobody takes them for repeats. We also tried thin arches where a section begins. They crossed names and buttons, so they're gone. With the land and these lights there is enough beside the page, so we left out the low blocks too.
- **The calm flat page has the same land as thin still lines** at its two outer edges, drawn from the same heights (`tools/still-land.mts`). With high contrast colors there is none, because it would only be in the way there.
- **The lights at the edges are only in wide windows.** On a phone words begin right beside them, and each light looked like a bullet point.
- **An hour in the ring is one solid block.** It was three rings behind each other, and at the sides they looked like loose threads.
- **A link always shows the headline of its part.** On a phone held sideways the bar covered it. There it may stop while the picture is still being built.
- **Everything small moves in one of three times:** 0.2 seconds for a button or a color, 0.3 for something that comes up, 0.45 for something that travels. There were twelve. `motion.ts` and `globals.css` have the same numbers, and a test compares them.
- **Few lights fly in thin strands.** The 568 jobs and the seconds of our check were a loose scatter in a stream made for thousands. Lights without a place in the next picture go out early.
- **The large file card goes under the menu line by line.** It turned gray as a whole before, just when the AI's answers came.
- **The names of the 44 projects come and go with their circles**, a whole row at once. Fading each name by itself made a picture come late. Before, rows of names stood alone on the road after the lights had left.
- **More road below the file card.** Seen from far away it is one stiff plate on a page that bends, so its lower end touched the next headline in every wide window. A test keeps them apart.
- **The free space around words fades with the words.** It ended all at once before, and a bundle of lights popped up.
- **The rope's lights come and go in the order in which they lie now.** The rope runs all the time, so an order fixed at the start was wrong after a few seconds.
- **Tablets show the names under the 44 circles**, from 700 dots wide instead of 940, and held upright always six in a row. Phones have no room for names, so there the button above says which circle is chosen. The finder keeps 940, because its rows are lower.
- **On the smallest phones the demo has no menu**, as on a phone held sideways, because it covered the headlines. There is a Leave link instead, and the time stands there without its limit.
- **The mark in the bar lies 4 dots above the bar's edge.** On the edge it was white on white where a light page passes.
- **Upright, on the flat page and in the demo, the panel of the gate lies between the sentence and the number.** Its edges ran through both before.
- **On upright tablets the edge of the road has no small lights**, because they stood right before the first letters, and the molecule is as wide as the road.

## One long page in 3D, night of December 25 to 26, 2026

The owner asked for the first page to be built again. It should feel like the ride of the first demo (`reference/carbonsense-ride-demo.html`), with our lights, and with cards that lift like on their AI receptionist site. This replaces everything further down about the flat floor that levels out, the low tiles, the discs, and lights that lie on the floor.

- **The whole first page lies in 3D from the first screen to the last.** You travel along it with your own scrolling, always at the same speed. New parts arrive close to you at the bottom. What you have read moves away and rolls over the far edge. Nothing snaps, slows down or moves by itself.
- **The camera has the numbers of the demo**, except one: it looks down at 39 degrees instead of 30. At 30 our words looked squashed. We made them larger first, as asked, and then raised the camera that little.
- **Words lie on the page and never stand up.** Every heading, card and button floats a bit above the page, with a soft shadow. What you point at rises, stays parallel, and its shadow moves away and gets softer. The heights and the darkness of the shadow come from the receptionist site (26, raised 44). The keyboard and a finger lift things too. Only the menu isn't part of the page.
- **Words are about one and a half times as large as on a flat page**, because further away they look smaller. The parts lie closer together than in our first try, which had long empty stretches.
- **Pictures are real figures again.** CO₂ is three balls with bonds, "1 in 13" is thirteen balls, each project is a small galaxy with a thick middle, and the rope, the ring, the piles, the bars and the tree have depth. This replaces the discs, which had replaced balls the evening before. All of them show the same amounts as before.
- **Every light that is large enough is a small ball.** On all pages, with light from the upper left, a dark side and a soft shadow on its tile. They were flat discs, and next to the figures of the first page they looked like stickers. In flight a large one stays a ball with a thin tail. Very small lights stay as they were. The picture you can save and the drawing without a graphics chip show the same balls.
- **Balls look round everywhere in the window.** A camera stretches things near its edges, so a ball there would look like an egg. Each figure is drawn as if you looked straight at it.
- **Lights part around words.** On the way from one picture to the next they fly above and beside the page, and go out before they would cover a word.
- **The way is flat for two window heights and then bends down.** Those are the demo's sums. Words, page and lights all use the same ones (`bend.ts`), and a test compares them.
- **The browser can still find everything.** It thinks a page is flat, so links to far words and the search in the page went to the wrong place. Pieces nobody can see wait below the window now, and when the browser wants to show one, the page scrolls there.
- **Small words far away are softened a little on screens with few dots.** There the browser skipped whole rows of a squashed letter, and it looked torn. Screens with many dots, such as phones, don't need it. Firefox does without, because it lost pictures over it.
- **Phones have the picture above its words, and a quarter of the lights.** Phones held sideways and nearly square windows have a layout of their own.
- **Who asks for less motion gets a calm flat page.** So do people with high contrast colors, without a graphics chip or without scripts, and very small windows, such as a page zoomed to 400%. The talk under `/demo` stays flat as well, because slides are read from the back of a room. Their pictures, and the ones on the finder, are the same balls and galaxies, seen from a little above. They stand still for people who asked for less motion.

## Lights, evening of December 24, 2026

`IMPROVE.md` and the owner's messages after it replaced the flat pictures below. Where they disagree, the newest message won. What it says about the flat floor, tiles and discs of the first page was replaced by the section above.

- **Every light is one real check.** 14,303 of them, on one canvas for the whole site. The other pages use their own data: seconds, grams, hours, findings.
- **The page opens with a molecule of CO₂**, because the owner asked for something about carbon. We compared three: this one, a ball of 60 carbon atoms, and a carbon atom with its electrons. Everybody has seen CO₂ drawn like this, and its orange middle can be the repeats. Names under its parts say so. It lies flat since the page became a floor. It isn't a measurement of CO₂, and the page doesn't say it is.
- **The headline says what the site does:** "Stop testing the same code twice." It was "Stop doing it twice", and "it" could be anything. The box has a label, and its button says "Find repeats" and not "Look".
- **Colors: cool grays, orange and green.** Orange is a repeat or waste. Green is saved or clean. A test fails if another color slips in. Purple, peach and yellow are gone.
- **Geist is the font**, with Geist Mono for code. The heavy Archivo didn't look professional to the owner.
- **On the first page, scrolling is the camera over one flat floor.** In the night to December 25 the owner asked for the flight to be flat, parallel and clean, and then for a little height. All sections lie on one floor with one grid, each one below the last. As you scroll, the floor tilts back, what you have read disappears above, the next section comes from below, and the floor levels out again, so the words face you. For ten hours the next section lay ahead and the old one left at the bottom. The owner said that felt like starting in the middle. It never scrolls by itself. This replaced a flight between 41 glowing balls.
- **The lights fly in real 3D now** (evening of December 25). The owner missed the feeling of a ride. We laid pictures of the first demo and of the site side by side. In the demo the page stays tilted all the way, you can nearly see the horizon, the speed is even, and things stand between you and the floor. On the site the floor was tilted for only a third of the way, faded out soon, slowed down a lot at both ends, and every light crept along the floor at the same size. So the floor now tilts 59 degrees and stays there for more than half of the way, the camera goes higher, there is more floor between two sections, and the lights rise and wind around the camera.
- **We compared three flights:** a tilt of 54 degrees, a lower and wider one, and a dive the other way round, where the next section waits far below and the old one passes over your head. In the first, most near lights left through the top of the window. The dive really flew forward, but what you have read grew large instead of moving away, and it no longer felt like the demo. We kept the lower one and put its camera a little higher, because its headings ran out of the window.
- **The lights fly as one ribbon, and not as a swarm.** Each light on a way of its own looked like dust, which the owner didn't like before. Neighbours stay together now, so you see one winding stream, also when you stop halfway. From the flight between glowing balls we kept the lights that grow and go soft when they come near, and the ones that go out before they reach a word.
- **Things have three heights.** We built three versions: a low one (tiles 10, 16 and 26 px thick), a medium one (20, 30 and 48) and a taller one (30, 46 and 70). The low one hardly looked 3D. In the tall one thick circles hid the names behind them. We kept the medium one. Pictures and circles are lowest, cards are higher, and what you point at is highest.
- **The lights travel with you, and circles swirl.** The owner missed the moving balls and the swirl of the 44 projects. So the lights leave one picture and swirl into the next, tied to the scrolling, and each circle turns slowly with two soft arms of light. Before that, every section had all 14,303 lights of its own, so two pictures showed each check twice. The arms are only there for looks, and stand for nothing. After 45 seconds without a movement everything rests, because a site about waste shouldn't draw for nobody.
- **The lights are only drawn when something changes.** The engine compares everything a picture is made of with the one before, words included, and leaves it alone when they are the same. We say so under "How we know", because a site about repeats had some of its own.
- **The menu's jumps can be undone with Back.** They used to replace the address, so Back left the site.
- **Half a name is enough in the finder.** A word without an owner costs two questions to GitHub: the newest projects of a person with that name, and the best known projects called that. Copies of other projects are left out, because their checks are usually off.
- **The same place always shows the same picture**, from above or from below. The first version of tonight's page chose the next picture by itself, and changed its mind halfway.
- **A jump with the menu doesn't fly past everything.** That would be a blur. The page goes out for a moment, and you arrive over the last piece of the way.
- **Every section stays a while before the floor moves, and the 44 projects stay longest.** The owner couldn't look at the circles long enough. You can now scroll 1.2 windows further and they still face you. The others stay for a quarter of a window. Whoever asks for less movement gets still pictures and no empty room.
- **Phones get thinner tiles, a wider grid and a quarter of the lights.**
- **No light is drawn behind words.** There are no dark patches or see-through covers.
- **Buttons are dark with a streak of colored light on the edge.** It turns towards the mouse, is stronger when you point, and tighter when you press. On white buttons nobody could see it. The model is the free Specular Button from React Bits. We wrote our own in CSS, because one graphics program for each button is too much for a page.
- **The best hour is always for a three hour job on the first page**, and the page says so. When the hours are nearly equal it says how little waiting would help, and to run it now.
- **Give back ends with a tree.** It was a wave of dots, which looked like the opening the owner found strange. We drew a tree, a sprout on a hill and one large leaf. The tree won: you see at once what it is, it grows from the ground up as the lights land, and its 1,076 leaves are the repeats.
- **"1 in 13" is thirteen discs, and one is orange.** It was a planet with rings, which looked good and explained nothing, and then thirteen balls. On a flat floor, everything lies flat. Every disc has the same number of checks, so the picture is the sentence.
- **The stream at the gate is a rope.** We compared flat lanes, a net around a tube, a road in perspective, and a rope with one strand for each project. In the rope you can follow claw-code, the project with the most repeats, as one orange strand, and you see the gate squeeze it. Phones keep the flat lanes, because a quarter of the lights is too few for a rope.
- **The projects stay circles.** We tried bars and one large globe. Names didn't fit under the bars, and the globe hid half of the projects.
- **The hours stay a ring.** We tried bars and a pie. The ring has room for the answer in its middle, and you can turn it.
- **On a short phone the opening is taller than the window.** An iPhone shows about 664 dots of height once Safari's bars are there. The words took all of it, and the molecule was as small as a pea. Now you see it cut off at the bottom, which also says that there's more below.
- **The hours a job may run are a sentence above the bar.** They were labels on the two handles, and ran into each other when the handles were close.
- **Every project in the finder has its own address**, so Back returns to the one before. Paper gets black words and no lights.
- **The first Tab shows "Skip the menu".** Nobody sees it without a keyboard, so it costs nothing.
- **The ring of clean hours uses one scale for every day.** Before, each day was stretched to the full height, so 4% looked like a huge difference. The ring is calmer now on most days, and it's honest.
- **"39 seconds became 6" plays ten times too fast on purpose, and says so.** At the real speed most people had scrolled on before the point. The real speed is one press away.
- **Three of the 44 projects had no code checks** in what we read, so there are 41 circles.

**Not tested:** a real phone, a real Windows computer, the Safari app itself (only its engine), and a screen reader with a person using it.

## A simple site, afternoon of December 24, 2026

The owner didn't like the look at all, and asked to redo everything as simple as their AI receptionist site, flat on the page, with something happening when you point at it. This replaces every earlier note here about the ride, the flat view, the land, the big 3D letters and the electric colors.

- **The 3D ride is gone**, and Three.js with it. The page is flat, one color for each part, with one huge word and one thing to do.
- **Colors: green, paper, brick, yellow and ink.** Brick means dirty power or waste. Yellow is a repeat, or something to notice. Green is clean or done. A test fails if another color slips in.
- **The objects are real 3D models, photographed from above.** Drawings in the browser kept looking cheap. A picture made in Blender has real light, weighs little and can't stand in front of anything. All 31 come from code in `tools/studio`. No AI picture tool was used.
- **Two pictures for each object**, the thing and its shadow, so pointing at it lifts it off the page.
- **The Ferris wheel, the coaster, the pill menu and the magnetic buttons stay**, because the owner asked for them by name. The wheel picks an hour and the coaster is the chart.
- **Gone with the ride:** the button for the flat view, the resting mode, the small meter in the corner, the stop called How it works, and the wheel of helpers at Give back, which is a plain list now.
- **Archivo is the font for everything**, and Atkinson Hyperlegible Mono is for code. One family looks calmer than two.
- **The sliding checks have a Pause button**, because anything that moves by itself for more than five seconds should have one.
- **Club stickers changed with the colors.** They are yellow, sand, green, mint, white and brick.

## Carbon, evening of December 23

The owner asked for readable big words, a stronger and scenic background about carbon, the best 3D we can make, two soft colors and one jarring one at 45, 45 and 10 parts, one button style, and studies next to the joules. This replaces the sea, the pier, the visitors and the Tilt Warp font described further down.

- **Three colors and no others.** Graphite blue and paper are the two soft ones. Ember orange is the jarring one, and it always means burning carbon, electricity, what holds atoms together, or a thing you can press. Blue and orange are opposites, so the ember jumps out. A test fails if any other color gets in. `tools/colors.mjs` measures the shares in pictures of the ride: about 46% blue, 48% paper and 6% ember. Ember stays under the 10% asked for, because more of it made the words harder to read.
- **The scanner was tried on code we didn't write.** Python's own library and npm, 495,450 lines. It went from 122 finds to 34, because many were wrong. The 60 test pieces stay as they were, and the new cases are kept apart in `real.test.ts`, so the score on the page isn't made to look better with them.
- **One part of each page is orange.** The owner asked for 45% blue, 45% white and 10% orange. On the pages after the ride, the orange part is the thing to do there or the thing to watch out for, such as the one exception on Privacy. Measured on 11 pages at 1440 wide: 48% blue, 42% white, 10% orange.
- **Shared tickets wait for the owner.** They show on the front page only after a yes on the page `/owner`, which opens with words the owner makes up (`OWNER_KEY`). There's still no account and no password kept anywhere: the words stay in that tab.
- **Seven things made with carbon stand on the road between the stops.** The road was empty there. The atoms sit where the real ones do. On a phone the road is too narrow for that spot, because they would stand behind the big words. There each one stands between the first and the second card of a stop.
- **The land is made of carbon.** Carbon atoms join in six-sided rings, so the road is a sheet of graphene and the land beside it is thousands of six-sided columns. Diamonds are carbon too, and stand at the start and at Proved. One CO₂ molecule floats for every 4 grams per kWh of the hour you're riding through, and the cracks glow more when the hour is dirtier. Rivers of burning carbon get wider when power is dirtier. So the scenery is also a chart.
- The road's color changes with each stop: blue and paper take turns, and only Wasted is ember.
- **The big words are Archivo**, wide and heavy, cut down to the few letters the titles need. Their faces are plain. Each word has a thin rim in the opposite shade, so it stays readable whatever stands behind it. On blue the titles are yellow. They were white with a yellow edge, and small ones on a phone were hard to read, because white and yellow are almost equally bright.
- The picture goes through a film step before you see it: strong lights bleed a little, and the corners are darker. Slow computers get a simpler version by themselves.
- **"The chromatic button on dev creates" couldn't be found.** devcreates.com is an empty parked page. React Bits has no button with that name, and its paid part wasn't bought. The nearest free one is the "Specular Button", where light runs along the rim. Ours is our own code: a rim of blue, white and ember light that turns toward the pointer. Every button on the site uses it.
- Club stickers used pink, mint and lime. They are orange, peach, blue, ice, white and steel now.
- **6 watts stays**, but the page now shows who measured what: 1.3 to 3 watts for one busy core, about 10 for a whole laptop. Two calculators assume 15 and 22. We only cite pages we opened and read, and each one says what it leaves out.
- **The site is presented for Technovation 2027.** The idea and the grid API come from the 804 Hacks CarbonSense team. The owner says they agreed to both and to the MIT license. About names the team and no person. The link to the API's docs stays, and its address has a first name in it, because that's where the docs are.
- **The site's folder lists everything it needs.** Vercel starts in `apps/web`. A clean copy built from there failed four times, because packages were only listed for the whole project. GitHub now does that build on every push.

## The look before that, December 23

The owner said the first look was bad: the letters, the empty backgrounds, the flat colors. They asked for the 3D quality of their own receptionist site, a strong idea like its telephone, loops on the coaster, and a stop that explains the code. That replaces the flat poster look and the ban on that site's ideas in section 4.8 of the spec. No code was copied from it.

- **The one strong idea is an electric meter.** Code uses power and nobody can see it, so the first thing you meet is a meter plugged into this very page. It really counts. Its lever runs a wasteful loop on your computer, and the loop always stops after six seconds.
- The meter times our own code and counts 6 joules for each busy second. It can't see the graphics chip, the screen or the browser, so it is labelled Estimate and the page says the real number is higher.
- **The font is Tilt Warp**, drawn after shop signs. Climate Crisis and its melting are gone. Waste is now shown as heat: the word glows until the fix is in.
- Everything is lit by one sun or moon with real shadows, and the lamps come on after dark. Lying flat, the light turns plain white, so the colors match the page.
- **The background is the sea now.** The owner asked twice for another background: first it was empty, then it was a strip of farmland that looked busy. The road was already made of planks, so it became a long pier off Virginia, with islands, boats, a lighthouse, gulls and dolphins. Water is calm enough to read over and still never empty. The power plants still follow the real fuel mix, and the wind turbines stand in the water.
- **Only scrolling moves the trains**, on the first page and in the small coaster on the other pages. The owner asked for this. Before, three trains ran by themselves. A click still sends the small one round once.
- The road between two stops was bare. Now it has visitors, stalls, benches, and a painted picture of what comes next. The visitors are decoration and are never counted or shown as users.
- **The loops don't mean anything.** The track's height is still the forecast. The hour stands still while the train goes round.
- The signs are dark show boards with lamps, because a lit road and a flat page color can never match exactly.
- The big wheel moved to Clean hours, where you use it. A second one stands behind the first stop, and clicking a cabin takes you there.
- On phones the sign over the train is hidden, because the coaster is at the edge of the screen.
- "devreacts" is most likely React Bits. Nothing was bought or copied from it. "prodereavts.com", used "to make sure the site is good", is most likely React Doctor. We ran it on a separate copy with the internet blocked, so nothing was sent. Of its 70 remarks, the ones that were real are fixed: shader math that only works on some graphics chips, a drag that could get stuck, a measurement that kept running after its fixes changed, and three lists that weren't real lists. The rest were read and left alone, mostly long functions and words about style.

## The ride

- **Signs and cards are the page's own elements, not textures.** The spec suggested drawing live HTML into the 3D scene in Chrome and taking pictures of the page for Safari and Firefox. Instead, the canvas has a transparent hole exactly where each sign stands, and the real element is carried there with the same camera as a CSS matrix. The result is one path for every browser, text the browser draws itself, and links, selecting, typing and focus that simply work. Nothing is moved in the document, so going flat and back can't lose anything.
- **The poster and the ride have different spacing.** A standing thing hides the road behind it, so the ride needs more room than a poster does. Each thing slides between its two places during the fold.
- **Titles stand on the top edge of their card, on one line and on a plate of their own.** They used to stand on posts and look over the cards. The owner said twice that things stand too high, and a picture at the owner's own window size showed it: two-line titles ran into the menu. Now each stop is measured with the real camera and made smaller until it rests well below the menu, and everything lies down before its top would slide under it.
- **What you have passed leaves the road.** Old cards used to lie there, right behind the next title.
- **The road is polished.** It shows what stands on it, drawn once more from below at half the size. Titles aren't in it, because up there they'd only be a smudge.
- **Where things touch it's dark, and far things are soft.** Both are worked out from how far away each dot is. The far road goes deep blue, so the lit columns glow in it.
- **One number for each hour.** The API's `/grid/status` holds two answers for the same hour, 320 and 394 grams at noon on December 24. `SPEC.md` says they match, but they don't. The page showed both. Now everything uses the forecast, because every choice here compares hours, and the grid's explanation names the other number.
- **Nothing you read stands in the top fifth of the window.** The owner said a third time that the 3D is too high. The pictures showed why: cards stood well where the ride stops, but climbed as you scrolled on and stayed right under the menu. Now a title and its cards lie down together before that, they're a little smaller so they still stay long enough to read, and everything beside the road sinks where the road rolls up. The price is a stretch between stops where only the sentence on the road is there.
- **A label is whole or not there.** If a wheel or a card would cover part of it, it folds away, and molecules shrink where they would cross it. A carbon model right behind a wheel lies down until the wheel is gone.
- **Lit columns are black with light in their tops.** Solid yellow blocks everywhere looked like toys, and they made the land noisy.
- **The ride draws as many dots as the screen has.** It used to stop at three quarters. On a slow or nearly empty computer it still draws fewer and leaves out the shadows, but now it tries again after a few smooth seconds. Before, it stayed blurry until the page was opened again. An ordinary monitor has few dots, and edges looked like stairs there. After a few smooth seconds it draws one and a half times as many each way and shrinks the picture. That's more work for the graphics chip, so it only happens where the chip keeps up, and it stops when the ride rests.
- **The first picture is drawn, not photographed.** A small script draws the empty road for the exact window size with the same camera, so nothing jumps when the ride takes over.
- On tall phones the camera is closer, so 18px text stays readable.
- React Bits pieces: none of its code is used. Each piece in section 7 is written here from its described behavior, so there is no licence question in a public repo.
- "Eight stacked blocks" for the fuel mix became one block for each fuel, with its height showing its share. Eight equal blocks can't show a fuel that is 2%.

## Numbers

- The grid API's numbers are labelled Estimate everywhere, because it reports `is_real_time: false`.
- The API's 5-minute points are averaged into clock hours, not into blocks counted from this minute, so "9 PM" means 9 PM.
- With today's API the day is nearly level (about 387 to 410 g), so the honest answer is often "Now is about as good as any time."
- Proof uses the sign test on 12 pairs: the 3rd to the 10th best result is a 96% range. It assumes nothing about the noise, and anyone can check it by hand. A bootstrap was tried first and called identical code different too often.
- Energy for a year uses EPA's yearly average for our region (270 g per kWh), never the API's number for this hour. An hour's estimate says nothing about a year.
- When energy can't be measured, we count processor seconds and guess 2 to 10 watts for a busy core. The range is wide on purpose.
- The washing machine and dehumidifier have no source for one use, so the page calls them our own guess and says how to check yours.

## The product

- **The helper isn't in the npm store yet**, so the site never tells people to type `npx carbonsense` by itself. It shows how to get it from the repo. One line in `content/helper.ts` changes that after the owner publishes it.
- The helper opens the same pages as the website, built as plain files, so there is one scanner screen to look after.
- The team's club server and the Claude fix don't exist in the helper's copy.
- A proof uses copies of the project. Fixes land on a new branch made without touching the open files.
- Dryers, dehumidifiers and consoles only get daytime hours, because they shouldn't run while people sleep.
- The page asks for the grid numbers through our server, which keeps them for an hour. Vercel's free plan runs timed jobs once a day, so the hour-long copy does most of the work.
- **A club's server never trusts a ticket.** It works the answer out again from the 24 measurements, and only takes chip names from a short list, so a ticket can't carry a message. It still can't see anyone's computer, and the page says so.
- Clubs set their own tables up the first time, so the owner only has to paste one address (`DATABASE_URL`).
- Limits on making clubs and adding tickets are roomy, because a whole class can share one internet address.
- Lenis and Motion aren't used. The ride has its own springs, and the browser's own scrolling works with every mouse, keyboard and screen reader.
- **The demo's proof is a saved, real measurement**, with its date. A website can't run code on somebody's computer, and pretending would break rule one.
- Pages you've opened are kept for when the internet is off. Only `/demo` saves everything at once, so other visitors don't download what they won't use.
- The content policy still allows small scripts inside the page, because Next.js needs them on pages made ahead of time. Nothing typed by a visitor is ever put into the page as code.
- Folding down to Flat view was compared dot by dot. Between 0.5% and 3% of the dots differ, more than the 0.5% we wanted. It is the soft edges of letters and the wheel, drawn by two different painters. Nothing moves: shifting one picture by a single dot in any direction makes the match worse. The electric meter was the worst, at 10%, because its flat drawing was a simpler one. Now it's drawn from the same measurements, and 1.9% differs.
- If the cleanest time is right now, there is no calendar file or cron line, because a reminder for the past helps nobody.
- After waiting for clean hours, the helper gives the CO₂ difference "by the forecast", marked Estimate. It never says that much was really saved.
- **The sky follows the hour you are riding through.** As the coaster goes through tomorrow, the sun sets, the moon and stars come out, and it gets light again. It uses the real height of the sun over Richmond. Dirty hours make the ground glow more, but only a little on days when all hours are alike.
- The API's number for now and its own forecast for the same hour differ by 5% to 10%. The page shows both and says they don't agree yet, because hiding it would look like a mistake to anyone who compares.
- `npm run dev` keeps clubs in the folder `.data`, so they can be tried without an account. The real site never does this.
- **Charts start at the cleanest hour, not at zero**, because today's hours differ by about 5% and a chart from zero would look like a flat line. Every page with a chart says the hills are stretched and gives the real difference.
- With a finger you tap a machine on the At home stop. With a mouse you can also drag it onto the track. Dragging with a finger would stop the page from scrolling.
- **Every other page has its own small drawing at the top**, on a six-sided column: a lighthouse for Learn, wind turbines and a clock for Clean hours, a lemonade stand for the demo. They are drawings, not 3D, so those pages stay light. Scrolling turns the wheel and the turbines where the browser can do that. In other browsers they stand still.
- **Clean hours can look three days ahead**, with the API's longer forecast. It's only asked for when somebody picks it. The first day keeps the numbers the wheel shows, because the API gives slightly different ones each time it's asked. If the API doesn't answer, the page says so and stays at one day, because a days-old guess about the coming days is worth nothing.

## The night of December 23, 2026: a sharper problem

- **The problem is now repeats**, not "wasteful code" in general. A finder, a gate and `carbonsense once` are the prototype. The scanner, clean hours and the rest stay, as what you do next. `docs/problem.md` has the evidence.
- **Timers, security checks and random tests don't count as repeats.** The first count included them and gave 1 in 11. Doing those again has a point, so the number on the site is the lower one, 1 in 12. The site says that we changed this after looking.
- **The gate runs the check whenever it isn't sure**, always runs on a timer, a re-run or a manual start, and only trusts an earlier run in which every step of the job really ran.
- **AI has one job: say if a job is safe to skip.** It runs on Groq because the owner chose that, with `openai/gpt-oss-120b`, a production model there that can be held to a fixed answer shape. The AI never writes code. Our code checks its answer and writes the lines.
- **The older "Ask Claude for a fix" in the scanner stays off** until there's a key for it, as SPEC says.
- **`GET /api/read-check` only says on or off.** The key never leaves the server.
- **Shadows no longer switch off and on** and the 3D world is kept while you're in the flat view, because rebuilding it froze the picture for a third of a second.
- **The menu pill moves with transforms only.** It answers the pointer after 70 ms, so crossing the menu doesn't make it jump.

## The night of December 23, 2026: louder colors

- **Electric blue, carbon black and an acid yellow.** The owner asked for jarring colors that make an impression. The soft blue, paper and copper are gone. White and pale blue are only there to read on.
- **The bright spots beside the road follow a rule now.** The owner said they felt random. Exactly one column in twelve is lit, in an even pattern, for the 1 in 12 checks that were repeats. The page says so, and turning the gate on puts them out in a wave. The skyline on the other pages follows the same rule.
- **The flat view has a land of its own.** The same six-sided cells, drawn in 2D. One color grows into the next cell by cell, the lit ones keep away from anything you read, and cells under the mouse lift. The sentences between the stops are one long line that your scrolling pulls through. Nothing moves by itself. Somebody who asked their computer for less motion gets still sentences.
- **The demo starts with real repeats**: 445 checks of one well-known project, saved in the site, so it works with the internet off. It also says that 2 of its 70 repeats ended differently.
- **The number that justifies the AI** is measured: our plain rules can't decide 474 of 568 real jobs. It says nothing about how good the AI is. That still needs the key.
- **Our own project uses our own gate** for types and unit tests on GitHub. The browser tests stay on this computer, because the ride needs a graphics chip.
- **The gate is a thing you can see.** Pressing "Try the gate" lets two striped arms down across the road, because a word on a button didn't show what the gate does.
- **Club colors are called Yellow and Lemon now**, not Orange and Peach. Old Orange and Peach stickers show as Yellow.
- **The Clean hours stop no longer starts with "done by 8 AM"** (section 9.4 uses that as its example). Late at night it left only a few hours to choose from, and the card named another hour than the wheel. You can still pick 8 AM.
- **Saved answers for every project in the picture.** A whole class on one Wi-Fi shares the 60 questions an hour that GitHub allows, and one project takes up to 5. `node tools/saved-answers.mjs` renews them. VS Code took the place of TheAlgorithms/Python among the suggestions, because more people know it.
- **We say that skipping repeats isn't our invention.** `skip-duplicate-actions` could do it since 2020. A judge can find that in a minute, so we say it first, and show our own count of who uses it: 1 of 44, with that part switched off.
- **457 tonnes on the first page** instead of 22 kWh for each project. It's one number for all public projects, from the biggest study we found. How we know gives its wide range, and says it's like 99 cars.
- **30 pictures a second isn’t slow.** Before the ride makes itself simpler, it draws nothing for seven frames and counts how often the browser asks. If the browser still asks only 30 times a second, that is its own pace (low power mode, energy saver), and nothing changes. The price is one pause of about a quarter of a second.
- **The chart comes to you.** On "At home" you can pick a thing up. Its chart is a card further on, so while you carry something a small copy of the chart slides in on the side where the thing isn’t. A thing that shouldn’t run while you sleep can’t be dropped at night.
- **The same tiles on every page.** The piles on the other pages lie on the low tiles of the first page, seen from straight above. There they never tilt, because those pages are tools you use while standing still.
- **The scanner leaves out copies of libraries.** A file counts as a copy when it lies in a folder such as `static` or `plugins` and its first lines give a version and a license, or the wrapper that libraries use. Somebody's own file with such a note in such a folder is left out too, but the page lists every file it left out. We don't name the student projects we tested on.
- **Explore is a map on a floor.** It was a room of balls you could turn. Now the 41 projects with checks lie in rows, and you drag, come nearer or press a circle. Since the night to December 26 each one is the same small galaxy as on the first page. The floor tilts 40 degrees so you see their height, and rows are further apart so that no galaxy covers a name.
- **The scanner reads Java, with fewer patterns.** SPEC names Python, JavaScript, TypeScript and Actions files, but many school classes use Java. It has only the 5 patterns that were nearly always right there, and no fixes of its own. The page now fetches a language only when a project has it.
- **The scanner's list mixes the kinds** (December 25). Sorted only by weight, the first ten of a large project were ten times the same. Now each find of a kind counts 15% less than the one before it, and files that are started by hand, such as `seed.ts`, count as once in a while until somebody says otherwise.
- **The gate's plain rules know Maven, Gradle and make word by word** (December 25). Before, `mvn test deploy` looked safe, because it begins like a test, and so did `pnpm release`. Now every word has to be one we know. `ssh`, `scp` and `rsync` count as sending. The count of jobs that rules can't decide was done again, with the projects' newest checks: 474 of 568 instead of 502 of 598.
- **The site copes with Google Translate instead of forbidding it** (December 25). Google Translate takes every text out of the page and puts its own in that place, and React pages break on that. `translate="no"` on everything would have been one line, but then nobody could read the site in another language. So `lib/translated.ts` remembers which translated piece stands for which text. It changes three built-in functions of the browser (`removeChild`, `insertBefore`, `appendChild`), and only once a page is really translated. Code, commands, project and file names are never translated.
- **The scanner still doesn't read HTML pages or notebooks** (December 26). 108 of our 614 small projects have JavaScript inside a page, so we tried it: 822 pages gave 4 finds, and 74 notebooks gave none. For that the site would have to fetch every page of a project from GitHub. It says now that it doesn't read them.
