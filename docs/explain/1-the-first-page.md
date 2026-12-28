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
- **Explore the lights.** The button on the first part. Every project lies on one large map, seen from straight above, the most repeats first. It's the same disc as on the page. You drag the map, come nearer, and press a name to open that project.

## How the lights move

Each picture is a list of 14,303 places (`shapes.ts`). A small program on the graphics chip moves every light from its old place to its new one (`engine.ts`). All lights are drawn with one command, and that's why it stays quick.

The page itself is an ordinary page. You scroll it like any other, and it never moves by itself. The part you're reading stands straight at the bottom of the window. Above it the page bends and becomes a road that goes away from you: it gets narrower and curves up at its far end, like a ramp. What you have scrolled past slides up that road, gets smaller and fades out before it reaches the menu.

The road is one list of numbers (`road.ts`): for each step along it, how high it's seen, and how large. The words, the lights and the road itself all use that list, so they stay together. Words hover over the road with a soft shadow under them. They stay parallel to the page, so letters are never squashed or slanted. The molecule, the ring and the tree stand on it.

The lights lie in one fixed layer behind the words (`stage.ts`). When a new part takes over the window, its picture is called. The old picture unwinds into three strands that turn around each other like a rope, with the orange repeats as its core, and the rope winds up into the new picture. A light shines up for a moment as it lands. That takes about a second and a half, however you scroll. When you go back up, they fly back.

There's never more than one light for a check. Words are ordinary text above the lights. The program knows where they are and draws no light there, so a stream goes out softly before it would cross a word.

Circles turn slowly, each one against its neighbors, and the rope of the gate runs on. Point at a project's circle, and its lights swirl around your mouse until you leave. When nobody has done anything for 45 seconds, they come to rest and nothing is drawn any more (`Rest.tsx`). The first movement wakes them.

Going to another page of the site works the same way: the lights fly on to that page's picture.

Beside the road lie thin lines like on a map, gray with some orange. They show no data. On the first page they are drawn together with the road, and on the other pages they're a still picture (`public/land.svg`). Repeats are always round lights, never lines.

**Nothing is drawn twice.** The program compares everything a picture is made of with the one before. When it's all the same, it draws nothing. Until December 25 it drew the same lights 60 times a second while you were reading, which was a repeat of our own.

**Less motion.** Someone who asked their computer for less motion gets finished pictures that stand still, on a flat page without a road. So does someone who asked for more contrast. Without a graphics chip, the same lights are drawn once with an ordinary pen.

**What was here before.** A 3D ride with a road, flat pictures of objects, a floor that tilted between the parts, from December 25 to 28 one long page that lay in 3D, and for a few hours a flat page. On the page in 3D even the words you were reading were slanted, and it looked crowded. The road we have now is flat where you read and has far fewer things beside it. All of them are still in the project's history on GitHub.
