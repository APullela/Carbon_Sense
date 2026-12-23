# Demo and offline

**Where:** `apps/web/src/components/Demo.tsx` and `apps/web/src/app/sw.js/`

`/demo` is for showing CarbonSense to a room. The text is bigger, the sample project is already scanned, and **Start over** puts everything back for the next person.

**The proof in the demo is a recording.** A website can't measure your computer, so the demo shows a real measurement we made earlier, with its date and the chip it ran on. It says so.

**With the internet off.** Browsers let a site leave a small helper script behind, called a service worker. It sits between the page and the internet. Ours keeps a copy of the pages you have opened. When you're online, you get the new page. When you aren't, you get the copy.

`/demo` asks it to save everything at once, and tells you when it's done. So open it once with Wi-Fi before you go on stage.

Clubs and new grid numbers need the internet. Without it, the grid numbers are the saved ones, with the day they are from.

## Check yourself

1. What does a service worker do?
2. Why does the demo show an old measurement and not a new one?
3. Which parts can't work offline?
