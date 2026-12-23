# The ride

**Where:** `apps/web/src/ride/` and `apps/web/src/components/Landing.tsx`

The page you see first is an ordinary web page. It has eight parts, with headings, buttons and forms. A screen reader or a very old computer can use it just like that.

The ride takes that page and stands it up. It uses two layers:

1. **The page itself.** Every card is still the real card, so its buttons and links really work. The browser tilts it with a rule called `matrix3d`, which says how to stretch a flat box so it looks like it is standing on a road.
2. **A drawing on top.** The road, the wheels, the coaster and the big words are drawn by the graphics chip with a library called Three.js. The drawing has holes in it exactly where the cards are, so you look through the hole at the real card.

Both layers use the same camera, so they line up.

**The road** is flat near you and then curves up like a skateboard ramp. One small piece of math, `bend()`, says where any point of the page ends up. It is written twice, in `shape.ts` for the browser and once more for the graphics chip, and both must match.

**Scrolling** moves the road, not the camera. Before anything is shown, `room()` in `engine.ts` walks through all the cards and leaves enough space so that nothing standing up hides what is behind it.

**The coaster is a chart.** Its height is the forecast: up when power is dirty, down when it's clean. The front train follows your scrolling, and its sign shows which hour you are at. The loops are only for fun.

The track is a long list of points. Each point also has an "up" direction. On a loop, "up" turns all the way round, so the cars and the wooden ties turn with it. See `coaster.ts`.

**The meter** counts how long this page's own code keeps your computer busy. `lib/meter.ts` adds up the time and counts 6 joules for each busy second. The lever starts `lib/burn.worker.ts`, a loop that asks "ready yet?" without resting. It always stops after six seconds.

**The land** is built once, from dice that always roll the same numbers, so it looks the same on every visit. A tree is made once and drawn hundreds of times in different places. See `world.ts`.

**The light** is one sun. The graphics chip first looks from the sun and remembers what it can see. Anything the sun can't see is in shadow. See `light.ts`.

**The sky** follows the train. `lib/sun.ts` works out how high the sun stands over Richmond at that hour, with the same math astronomers use, so it gets dark at the right time in summer and in winter.

**The first moment.** 3D takes a second or two to load. Until then `first.ts` draws the empty road with the same math, so nothing jumps when the real thing arrives.

**Flat view** lays everything down again. Someone who asked their computer for less motion gets the flat page straight away.

**Try it.** The stop called How it works lets you see the skeleton, unroll the road and move the sun.

## Check yourself

1. Why do the cards stay real web page boxes and not pictures?
2. What would you see if `bend()` in one place didn't match the other?
3. What does somebody see whose computer can't draw 3D?
