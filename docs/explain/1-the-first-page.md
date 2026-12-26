# The first page

**What it does.** Shows the problem with real data, lets you stop it by hand, and lets you try your own project.

**Where:** `apps/web/src/components/story/` for the parts of the page, and `apps/web/src/lib/lights/` for the lights.

## The one idea: every light is a check

We read 14,303 checks, so there are 14,303 lights. The 1,076 repeats are orange. No light is made up, and none is added to make a picture look better. On phones and slow computers only every fourth is drawn, and the page then says that each light is 4 checks.

- **Molecule.** CO₂. The repeats are its carbon, and the other checks are its oxygen. That's a picture, not a measurement: we don't know how much CO₂ those checks made.
- **Circles.** One for each project that had checks, 41 of the 44. The orange part is its repeats.
- **Thirteen discs.** Each holds the same number of checks. The orange one is all the repeats, so you can see what 1 in 13 means.
- **Gate.** The lights stream by as a rope with one strand for each project, and you drag a gate over them. On a phone the strands lie flat, because a rope needs more lights. The orange ones go out, and the number goes down to 0.
- **Bars.** Our own check without the gate and with it. Here each light is a tenth of a second, so each column is one second. It plays ten times as fast as it was, and says so. A button plays the real speed.
- **Two piles.** 568 real jobs. Plain rules could judge the 94 green ones, and an AI has to read the other 474.
- **Ring.** The next 24 hours. A longer bar is a cleaner hour. The scale is the same every day, so on a day when waiting hardly helps, the ring looks nearly even.
- **Tree.** The repeats are its leaves, and they're green, because a gate can stop them. The other checks are the wood.
- **Name.** At the end the lights write the project you looked up.
- **Explore the lights.** The button on the first part. Every project lies on its own low tile on one floor, the most repeats first. Its repeats are the heart, and its other checks lie around it. You drag the floor, come nearer, and press a name to open that project.

## How the lights move

Each picture is a list of 14,303 places (`shapes.ts`). A small program on the graphics chip moves every light from its old place to its new one (`engine.ts`). All lights are drawn with one command, and that's why it stays quick.

Your scrolling is the camera. All parts of the page lie on one flat floor, each one below the last, as on any page. When you scroll on, the floor tilts back until you nearly see its horizon, and stays like that for most of the way. What you have read moves away and disappears above, and the next part comes from below. There the floor is level again, so the words face you. Stop, and it stops. Scroll up, and you glide back.

The words are tilted by the browser, and the lights by the graphics chip. Both use the same few sums (`floor.ts`), so they stay together. In front of a part, the page is an ordinary page and nothing is tilted, which keeps the words sharp.

Circles, bars and cards are low tiles, like thick tiles on a table (`tiles.ts`). There are only three heights: pictures are lowest, cards are higher, and the one you point at is highest. Each tile is drawn as a pile of thin layers. The lights lie on top.

A part stays in front of you for a while before the floor moves. The 44 projects stay longest, because there is the most to look at.

The lights come along, and they fly in real 3D. Each one has a place beside you, a place along the way, and a height above the floor. They rise out of the old picture as one wide ribbon, wind around the camera, and come down into the next picture. So those near you are large, soft and quick, and those far away are small and slow. While you scroll they leave streaks, and when you stop halfway they hang in the air.

There's never more than one light for a check. The picture they left stays behind as an empty tile. The scrolling decides how far they are. Before a light is drawn, the program looks where it stands from your eye. If a word of the old or the new part lies behind it, that light goes out softly.

Circles turn slowly by themselves, each one against its neighbors, and the rope of the gate runs on. When nobody has done anything for 45 seconds, they come to rest and nothing is drawn any more. Then the page only looks eight times a second if something has changed, and wakes up at your first movement.

Going to another page of the site is different: there the lights fly over by themselves in one stream.

Words are ordinary text on the page. The program knows where they are and draws no light there. The small names under the circles are too many to look at one by one, so each row of names counts as one place. They also have a dark edge, for the few lights that still pass.

**Nothing is drawn twice.** The program compares everything a picture is made of with the one before. When it's all the same, it draws nothing. Until December 25 it drew the same lights 60 times a second while you were reading, which was a repeat of our own.

**Less motion.** Someone who asked their computer for less motion gets finished pictures that stand still. Without a graphics chip, the same lights are drawn once with an ordinary pen.

**What was here before.** A 3D ride, and after it flat pictures of objects. Both are still in the project's history on GitHub.

## Check yourself

1. Why does the page say "each light is 4 checks" on a phone?
2. What does the molecule show, and what doesn't it show?
3. Why is the floor level when you stop at a part of the page?
