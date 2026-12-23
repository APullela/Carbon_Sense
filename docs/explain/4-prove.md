# Prove

**Where:** `packages/energy/src/index.ts`, `packages/helper/src/prove.ts` and `packages/helper/src/measure.py`

Anyone can say a fix saves energy. We check.

**Two copies.** The helper makes two copies of your project, one with the fix and one without. Your own files aren't touched.

**Taking turns.** It runs your command 12 times on each copy, in turns: before, after, after, before, and so on. If your computer gets warm or another app wakes up, both sides feel it.

**Measuring.** macOS counts the energy each program uses, in joules. `measure.py` reads that count when your command ends. On computers without it, we count processor time and say the energy is an estimate.

**Deciding.** Now there are 12 pairs. For each pair we work out the saving in percent, and put all 12 in order from worst to best. We ignore the two lowest and the two highest. What's left, from the 3rd to the 10th, contains the true middle about 96 times in 100. This is called the sign test. You could do it with a pencil.

- **Proved:** all of that range is above zero, and the middle is at least 5%.
- **No real difference:** anything in between. This happens often, and we say so.
- **It got worse:** all of the range is below zero.

We tried two of our own sample fixes that turned out to make no real difference. They are on the How we know page.

**For a whole year** we multiply the saving by how often you say it runs, and by the yearly average for our region from the EPA. We never use one hour's number for a whole year.

## Check yourself

1. Why do the two copies take turns, and not 12 of one and then 12 of the other?
2. Why do we leave off the lowest two and highest two?
3. What does "no real difference" mean? Does it mean the fix is bad?
