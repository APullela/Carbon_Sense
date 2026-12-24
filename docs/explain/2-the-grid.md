# The grid

**Where:** `packages/grid/`, `apps/web/src/app/api/grid/` and `data/last-good.json`

Virginia's electricity comes from a big shared grid called PJM. Some hours have more solar and wind, some have more gas and coal. We show that as **grams of CO₂ for each kWh**. Lower is cleaner.

**From fuel to grams.** Every fuel has a number for how much CO₂ it causes, counted from building the plant to running it. Those numbers come from the IPCC and are in `factors.ts`. We multiply each fuel's share by its number and add them up.

**Where today's numbers come from.** Our team's own API gives a forecast for 24 hours. It says itself that its numbers are not real readings yet, so we label them **Estimate**. We never call them live or measured.

**Finding the best time.** `bestWindow()` in `window.ts` tries every start time that still meets your deadline, works out the average for each, and keeps the lowest. If the best one is less than 5% cleaner than now, we say "Now is about as good as any time", because it is.

**When the API sleeps.** Our server keeps its last answer for an hour. If the API doesn't answer, the site uses a saved copy and says which day it is from. A page that stays open asks again when a new hour begins (`watch()` in `apps/web/src/lib/grid.ts`), and numbers older than two hours get their date. `believable()` throws away numbers that can't be right, like 5 grams or 5,000.

**The five labels.** Every grid number on the site has one: As of a time, Estimate, Forecast, From a day, or Sample.

## Check yourself

1. Why does nuclear have a number above zero?
2. Why do we say "now is fine" when the best time is only 3% cleaner?
3. What happens on the site when the API doesn't answer?
