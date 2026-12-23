# Decisions

## The ride
- **Signs and cards are the page's own elements, not textures.** The spec suggested drawing live HTML into the 3D scene in Chrome and taking pictures of the page for Safari and Firefox. Instead, the canvas has a transparent hole exactly where each sign stands, and the real element is carried there with the same camera as a CSS matrix. The result is one path for every browser, text the browser draws itself, and links, selecting, typing and focus that simply work. Nothing is moved in the document, so going flat and back can't lose anything.
- **The poster and the ride have different spacing.** A standing thing hides the road behind it, so the ride needs more room than a poster does. Each thing slides between its two places during the fold.
- **Big words stand on posts behind their cards and look over them**, like a sign on a hillside. On the ground they were hidden by the cards in front.
- **The first picture is drawn, not photographed.** A small script draws the empty road for the exact window size with the same camera, so nothing jumps when the ride takes over.
- On tall phones the camera is closer, so 18px text stays readable.
- Paper power plants stand beside the road. How many there are of each follows the fuel mix.
- React Bits pieces: none of its code is used. Each piece in section 7 is written here from its described behavior, so there is no licence question in a public repo.
- "Eight stacked blocks" for the fuel mix became one block for each fuel, with its height showing its share. Eight equal blocks can't show a fuel that is 2%.

## Numbers
- The grid API's numbers are labelled Estimate everywhere, because it reports `is_real_time: false`.
- The API's 5-minute points are averaged into clock hours, not into blocks counted from this minute, so "9 PM" means 9 PM.
- With today's API the day is nearly level (about 387 to 410 g), so the honest answer is often "Now is about as good as any time."
- Proof uses the sign test on 12 pairs: the 3rd to the 10th best result is a 96% range. It assumes nothing about the noise, and anyone can check it by hand. A bootstrap was tried first and called identical code different too often.
