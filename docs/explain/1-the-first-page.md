# The first page

**Where:** `apps/web/src/components/Landing.tsx`, the pieces beside it, and `tools/studio/` for the pictures

The first page is seven bands, one under the other. Each has one color, one big word and one thing to do. It works like any web page: scrolling scrolls, and nothing follows you around.

**The checks that slide by** are at the top (`Lane.tsx`). Every white coin is a check that ran for the first time. A yellow one is a repeat. When a repeat comes, the gate's arm comes down and takes it out. **Take it away** shows what happens without a gate, and **Pause** stops it.

**The twelve coins** under "1 in 12." are the main number, drawn. One of them is yellow.

**The wheel** (`Wheel.tsx`) is the next 24 hours. It has eight cabins of three hours each. The green one is the one you picked, or the cleanest one. It turns slowly, and waits while you point at it, so you can press a cabin. The browser turns the wheel one way and every cabin the other way, so the cabins always hang straight.

**The chart with the car** (`Strip.tsx`) is a coaster. High track is dirtier power, low track is cleaner. The car stands at the hour when your job should start, and drives there when that changes. The hills are stretched so you can see them, and the page says so.

**The meter** (`Gauge.tsx`, `lib/meter.ts`) counts how long this page's own code keeps your computer busy, and counts 6 joules for each busy second. The lever starts `lib/burn.worker.ts`, a loop that asks "ready yet?" without resting. It always stops after six seconds.

## How the pictures are made

Nothing here is a photo of a real thing, and no AI drew it. Each object is written in code in `tools/studio/things.py`. A washing machine is a few boxes, rings and balls with soft edges. A free program called Blender puts it on a table under one lamp, and works out where the light goes.

We take two pictures of each object from straight above: the object without its shadow, and the shadow alone. The page puts one on top of the other. When you point at an object, it goes up and its shadow goes the other way. That's the whole trick, and it's two lines in `globals.css`.

The wheel, the gate's arm and the lever turn. If their shadow turned with them, the light would seem to walk around. So their shadow is moved to the lower right first and turned second, and it always falls the same way.

**Less motion.** Someone who asked their computer for less motion gets a page that stands still. The wheel doesn't turn and the coins don't slide.

**What was here before.** Until December 24, 2026, this page was a ride in 3D. It was heavy and loud, and things covered each other, so it's gone. Its code is still in the project's history on GitHub.

## Check yourself

1. Why does every object need two pictures and not one?
2. What does the height of the car on the chart tell you?
3. What does somebody see who asked for less motion?
