# The first page

**What it does.** Shows the problem with real data, lets you stop it by hand, and lets you try your own project.

**Where:** `apps/web/src/components/story/` for the parts of the page, and `apps/web/src/lib/lights/` for the lights.

## The one idea: every light is a check

We read 14,303 checks, so there are 14,303 lights. The 1,076 repeats are orange. No light is made up, and none is added to make a picture look better. On phones and slow computers only every fourth is drawn, and the page then says that each light is 4 checks.

- **Molecule.** CO₂, as three round balls with their bonds. The repeats are its carbon, and the other checks are its oxygen. That's a picture, not a measurement: we don't know how much CO₂ those checks made. Each ball is a link: to the projects, to the repeats, and to the fix.
- **Circles.** One for each project that had checks, 41 of the 44, each a flat disc of rings that slowly turns. The orange rings in the middle are its repeats.
- **Thirteen balls.** Each holds the same number of checks. The orange one is all the repeats, so you can see what 1 in 13 means.
- **Gate.** The lights stream by as a rope with one strand for each project, and you drag a gate over them. On a phone it's thinner, because a quarter of the lights is drawn. The orange ones go out, and the number goes down to 0.
- **Bars.** Our own check without the gate and with it. Here each light is a tenth of a second, so each column is one second. They fill second by second as you scroll there. A button plays them at their real speed.
- **Two piles.** 568 real jobs. Plain rules could judge the 94 white ones, and an AI has to read the other 474.
- **Ring.** The next 24 hours. A longer bar is a cleaner hour. The scale is the same every day, so on a day when waiting hardly helps, the ring looks nearly even.
- **Tree.** The repeats are its orange leaves. The other checks are the wood.
- **Name.** At the end the lights write the project you looked up.
- **Explore the lights.** The button on the first part. Every project lies on one large map, seen from straight above, the most repeats first. It's the same disc as on the page. You drag the map, come nearer, and press a name to open that project.

## How the lights move

Each picture is a list of 14,303 places (`shapes.ts`). A small program on the graphics chip puts every light in its place (`engine.ts`). All lights of a picture are drawn with one command, and that's why it stays quick.

The page itself is an ordinary page. It never moves by itself, and it goes exactly as far as you scroll. Only on the road our own code (`glide.ts`) spreads each turn of the wheel over a few pictures, so that the page, the words and the lights move in the same moment. It opens flat. While you scroll the first half of a window, a camera leans back, and then you see the page as one long road: wide at your feet, narrower further away, and curved up like a wall at its far end. What you have passed goes up the road and fades out before it reaches the menu.

The road is a few sums (`road.ts`): for each place on the page, where the camera sees it, and how large. The graphics chip draws the wide bands, the dashed edges, the dark boards and the lines of the land with them. Every title, text and card gets a transform from the same sums (`Story.tsx`), so all of it looks like one ground. Titles lean up from it, and their thick sides are shadows drawn under each other. Cards and short texts stand up like low signs, by up to 17 degrees, so they're easier to read.

The bands are dark and light grays by turns. In the pictures, orange means a repeat, white means saved or clean, and gray is everything else. Green is not used: the lights used to turn green at some parts, and it looked like chance. Every board you can see is lit, so the same checks can be seen in two or three pictures at once.

The button under the list, **Flat view**, lays the page flat, and the page remembers that.

The lights lie in one fixed layer behind the words (`stage.ts`). When a board comes into view, its picture is wiped in: a slanted orange line runs over the board from left to right, in 0.8 seconds. At the same time its lights arrive: they fly there along the road from the board before it, which keeps its own lights. That takes 1.7 seconds, once for each board, on the way down. Lights in flight pass behind words.

The menu, the list beside the road and the Flat view button change the page behind a wipe of the whole window (`wipe.ts`). One color runs in, the page jumps while nobody can see it, and the color runs out. There's nothing to see on the way, so nothing can look broken.

A slow wave runs over every board, so its lights rise and shine one after another. Circles turn slowly, each one against its neighbors, and the rope of the gate runs on. Point at a project's circle, and its lights swirl around your mouse until you leave. When nobody has done anything for 45 seconds, they come to rest and nothing is drawn any more (`Rest.tsx`). The first movement wakes them.

A link to another page of the site uses the same wipe. Between the other pages the lights fly from one picture to the next, too.

Beside the road lies dark land with thin lines like on a map, and models made of wire (`Land.tsx`). They show no data. On a wide window there's also a list of the parts, short signs that point at things, and small numbers at the edge that say how much of the page lies behind you. On the other pages the same kind of lines flows slowly behind the page and bends around the mouse (`Ground.tsx`, with a piece from ReactDrops). A copy of the repo from GitHub shows a still picture there (`public/land.svg`), because that piece isn't in it. Repeats are always round lights, never lines.

**Nothing is drawn twice.** The program compares everything a picture is made of with the one before. When it's all the same, it draws nothing. Until December 25 it drew the same lights 60 times a second while you were reading, which was a repeat of our own.

**Less motion.** Someone who asked their computer for less motion gets finished pictures that stand still, on a flat page without a road. So does someone who asked for more contrast. Without a graphics chip, the same lights are drawn once with an ordinary pen.

**What was here before.** A 3D ride with a road, flat pictures of objects, a floor that tilted between the parts, from December 25 to 28 one long page that lay in 3D, and for a few hours a flat page. On the page in 3D even the words you were reading were slanted, and it looked crowded. After that came a dark road that was flat where you read. The road we have now follows a video the owner made of another site of theirs. All of them are still in the project's history on GitHub.
