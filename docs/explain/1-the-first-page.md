# The first page

**What it does.** Shows the problem with real data, lets you stop it by hand, and lets you try your own project.

**Where:** `apps/web/src/components/story/` for the parts of the page, and `apps/web/src/lib/lights/` for the lights.

## The one idea: every light is a check

We read 14,303 checks, so there are 14,303 lights. The 1,076 repeats are orange. No light is made up, and none is added to make a picture look better. On phones and slow computers only every fourth is drawn, and the page then says that each light is 4 checks.

- **Molecule.** CO₂, as three round balls with their bonds. The repeats are its carbon, and the other checks are its oxygen. That's a picture, not a measurement: we don't know how much CO₂ those checks made.
- **Circles.** One for each project that had checks, 41 of the 44, each a flat disc of rings that slowly turns. The orange rings in the middle are its repeats.
- **Thirteen balls.** Each holds the same number of checks. The orange one is all the repeats, so you can see what 1 in 13 means.
- **Gate.** The lights stream by as a rope with one strand for each project, and you drag a gate over them. On a phone it's thinner, because a quarter of the lights is drawn. The orange ones go out, and the number goes down to 0.
- **Bars.** Our own check without the gate and with it. Here each light is a tenth of a second, so each column is one second. They fill second by second as you scroll there. A button plays them at their real speed.
- **Two piles.** 568 real jobs. Plain rules could judge the 94 green ones, and an AI has to read the other 474.
- **Ring.** The next 24 hours. A longer bar is a cleaner hour. The scale is the same every day, so on a day when waiting hardly helps, the ring looks nearly even.
- **Tree.** The repeats are its leaves, and they're green, because a gate can stop them. The other checks are the wood.
- **Name.** At the end the lights write the project you looked up.
- **Explore the lights.** The button on the first part. Every project lies on its own low tile on one floor, the most repeats first. It's the same disc as on the page. You drag the floor, come nearer, and press a name to open that project.

## How the lights move

Each picture is a list of 14,303 places (`shapes.ts`). A small program on the graphics chip moves every light from its old place to its new one (`engine.ts`). All lights are drawn with one command, and that's why it stays quick.

Your scrolling is the camera. The whole page is one long sheet that lies in front of you, from the first screen to the last. When you scroll, you travel along it. What you have read moves away and rolls over the far edge, and the next part arrives at the bottom of the window, close to you. Stop, and it stops. Scroll up, and it all comes back. It never scrolls by itself, and it's never faster in one place than in another.

The words are laid down by the browser, and the lights by the graphics chip. Both use the same few sums (`bend.ts`), so they stay together. Those sums say for every place on the page how high in the window it is and how large. A page that lies down looks shorter than it is, so everything on it is made 1.24 times as long, like words painted on a street. That way the letters look right to you. Up to two window heights away the page is flat. After that it bends down, like paper over the edge of a table.

The page is longer to scroll than to travel: with a mouse it moves about a third slower than your scrolling, with a finger a little slower. Two small functions turn one into the other (`travel.ts`), and everything that needs a place on the page asks them.

Beside the page lies dark land in layers, like a map (`beside.ts`). It's only there to look at and shows no data. The orange line in it isn't a repeat: repeats are always round lights.

Every piece of text, every card and every button lies on the page, a little above it, with a soft shadow. Point at one and it comes up towards you, always parallel to the page, and its shadow moves away and gets softer (`lay.ts`). The Tab key does the same, and so does a finger. It's all ordinary text, so you can select it, type in it and follow its links.

There's one difficulty. The browser thinks a page is flat, so when it looks for a link that is far down, it scrolls to the wrong place. That's why pieces nobody can see yet wait below the window. When the browser wants to show one, our code notices and brings you there.

The pictures stand on the page as real 3D figures (`figures.ts`): balls, a rope, a ring, piles and a tree. A light on the side that faces away from you is hidden by the figure itself. They turn slowly, and you see them from another side as you pass. The program draws them with a camera of their own that looks straight at them, because a ball near the edge of a wide picture would look like an egg.

A part of the page is long enough that its picture stays for a while. The 44 projects stay longest, because there is the most to look at.

On the way from one picture to the next the lights fly in real 3D, beside or above the page. The old picture opens in order, its lights follow one path in neat lanes, and the new picture builds up in order. Each trip has a path of its own (`motion.ts`). When you stop halfway they hang in the air, and when you scroll back everything happens the other way round.

There's never more than one light for a check. The scrolling decides how far they are. Before a light is drawn, the program looks where it stands from your eye. If a word of the old or the new part lies behind it, that light goes out softly.

Circles turn slowly by themselves, each one against its neighbors, and the rope of the gate runs on. When nobody has done anything for 45 seconds, they come to rest and nothing is drawn any more. Then the page only looks eight times a second if something has changed, and wakes up at your first movement.

Going to another page of the site is different: there the lights fly over by themselves in one stream.

Words are ordinary text on the page. The program knows where they are and draws no light there. The small names under the circles are too many to look at one by one, so each row of names counts as one place. They also have a dark edge, for the few lights that still pass.

**Nothing is drawn twice.** The program compares everything a picture is made of with the one before. When it's all the same, it draws nothing. Until December 25 it drew the same lights 60 times a second while you were reading, which was a repeat of our own.

**Less motion.** Someone who asked their computer for less motion gets a calm, flat page with finished pictures that stand still. Without a graphics chip, the same lights are drawn once with an ordinary pen.

**What was here before.** A 3D ride with a road, then flat pictures of objects, then a floor that was level at each part and tilted in between. All of them are still in the project's history on GitHub.

## Check yourself

1. Why does the page say "each light is 4 checks" on a phone?
2. What does the molecule show, and what doesn't it show?
3. Why do words far away have to be larger here than on a flat page?
