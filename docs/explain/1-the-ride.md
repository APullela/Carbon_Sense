# The ride

**Where:** `apps/web/src/ride/` and `apps/web/src/components/Landing.tsx`

The page you see first is an ordinary web page. It has eight parts, with headings, buttons and forms. A screen reader or a very old computer can use it just like that.

The ride takes that page and stands it up. It uses two layers:

1. **The page itself.** Every card is still the real card, so its buttons and links really work. The browser tilts it with a rule called `matrix3d`, which says how to stretch a flat box so it looks like it is standing on a road.
2. **A drawing on top.** The road, the wheels, the coaster and the big words are drawn by the graphics chip with a library called Three.js. The drawing has holes in it exactly where the cards are, so you look through the hole at the real card.

Both layers use the same camera, so they line up.

**The road** is flat near you and then curves up like a skateboard ramp. One small piece of math, `bend()`, says where any point of the page ends up. It is written twice, in `shape.ts` for the browser and once more for the graphics chip, and both must match.

**Scrolling** moves the road, not the camera. Before anything is shown, `room()` in `engine.ts` walks through all the cards and leaves enough space so that nothing standing up hides what is behind it.

**The coaster is a chart.** Its height is the forecast: up when power is dirty, down when it's clean. Your scrolling is the only thing that moves the trains. Scroll and they go, stop and they stop, scroll back and they back up. A sign over the front train shows which hour it is at. The loops are only for fun. They take no room along the road, so `far()` in `coaster.ts` gives each loop its share of the scrolling. Without that the train would jump round it.

The track is a long list of points. Each point also has an "up" direction. On a loop, "up" turns all the way round, so the cars and the wooden ties turn with it. See `coaster.ts`.

**The meter** counts how long this page's own code keeps your computer busy. `lib/meter.ts` adds up the time and counts 6 joules for each busy second. The lever starts `lib/burn.worker.ts`, a loop that asks "ready yet?" without resting. It always stops after six seconds.

**The land** is about carbon. Carbon atoms join in rings with six sides. The road is one flat sheet of such rings, called graphene. Beside the road the same rings become thousands of columns. They come from dice that always roll the same numbers, so the land is the same on every visit. One column in twelve is lit, because one check in twelve was a repeat. When the page makes your computer work hard, the cracks between the columns glow. Move the mouse over them and they rise. See `land.ts`.

**The gate** stands at Repeats. Press the button and two arms come down (`boom.ts`). When they land, a wave runs from them over the whole land, and every lit column goes out as it passes. The graphics chip does it alone: it knows how far each column is from the gate, and how long ago the gate fell. That's `outAt()` in `shape.ts`.

**What a press hits.** The browser thinks every card lies on top. In the picture, a wheel can stand in front of a card. So `under()` in `engine.ts` asks which of the two is nearer to you.

**The molecules** are a chart too. One CO₂ molecule floats for every 4 grams per kilowatt-hour. 400 grams means 100 molecules.

**The things on the land** follow the page: power plants in the grid's real mix of fuels, a data center that works hard at Repeats and rests at Proved, solar panels and wind turbines at Clean hours. They are in `shapes.ts`, and `world.ts` decides where they stand.

**The film.** The graphics chip first draws into a picture nobody sees. Then it lets the brightest spots bleed a little, like light in a camera, and darkens the corners. If a computer is slow, this step gets simpler by itself. See `look.ts`.

**The light** is one sun. The graphics chip first looks from the sun and remembers what it can see. Anything the sun can't see is in shadow. See `light.ts`.

**The polish** comes at the end, in `look.ts`. The road shows what stands on it, because the scene is drawn a second time from below. Corners get darker, because less light gets in there. Things far away go soft, like in a photo.

**The sky** follows the train. `lib/sun.ts` works out how high the sun stands over Richmond at that hour, with the same math astronomers use, so it gets dark at the right time in summer and in winter.

**Between the stops** stand carbon dioxide, coal, graphite, a nanotube, a diamond's atoms, a buckyball and a cut diamond. `forms.ts` works out where each atom goes and puts a rod between every two that touch. They turn with your scrolling.

**The first moment.** 3D takes a second or two to load. Until then `first.ts` draws the empty road and the land with the same math, so nothing jumps when the real thing arrives. The ride is built in small steps, with a short break after each, so the page keeps listening while it's being built. You can press Flat view at any time.

**When nobody is there.** After 45 seconds without a touch, time in the ride slows down and stops. Then nothing is drawn at all, until you move. A page about computers that work for nothing shouldn't do it itself. Code: `loop` and `REST` in `engine.ts`.

**Slow, or saving the battery?** A page is asked for a new picture 60 times a second, and a laptop or phone in low power mode asks only 30 times. For a while the ride took that for a slow computer. It got blurry and then went flat by itself, on a computer that was fast enough. Now it first draws nothing for seven pictures and counts how often it's asked. If the asking itself is slow, nothing changes. Code: `pace` in `engine.ts`.

**When the graphics chip gives up.** A sleeping laptop or a full phone can throw the picture away. Then the ride is built again in the same place, up to three times. Code: `webglcontextlost` in `engine.ts`, and `lostAt` in `Landing.tsx`.

**Flat view** lays everything down again. Someone who asked their computer for less motion gets the flat page straight away.

**Try it.** The stop called How it works lets you see the skeleton, unroll the road and move the sun.

## Check yourself

1. Why do the cards stay real web page boxes and not pictures?
2. What would you see if `bend()` in one place didn't match the other?
3. What does somebody see whose computer can't draw 3D?
