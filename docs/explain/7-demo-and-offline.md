# Demo and offline

**Where:** `apps/web/src/components/Demo.tsx` and `apps/web/src/app/sw.js/`

`/demo` is for showing CarbonSense to a room. The text is bigger, everything is loaded, and **Start over** puts it back for the next person. It goes from top to bottom:

1. **Find the repeats.** 445 real checks of one well-known project. Press the button and the 70 repeats light up. Press again and the gate stops them.
2. **Is it safe to skip?** Press **Write its gate**. The AI, or our plain rules when it's off, says which jobs only look at files. Our code writes the lines.
3. **Make what's left lighter.** Hold the button to accept a fix.
4. **Prove it.** The measurement for that fix shows up, with the answer. Before you accept one, the one that helped is already there, and it says so.
5. **Run the rest when power is cleaner.** The best hours of the next day.

If somebody asks "does it work for real?", open `/repeats`, press **Carbon_Sense** and show the check that our own gate stopped. Or ask them for a project they know, look at it together, and press **Copy a note for the project**. The site writes the note, and a person decides whether to send it. Looking up a new project needs the internet. For the four projects under **Or try**, the page has the answers we read earlier, and shows them with their date when GitHub doesn't reply.

**The repeats and the proof in the demo are recordings.** The 445 checks were read from GitHub on December 23, 2026 and are saved in the site. A website can't measure your computer, so the demo shows a real measurement we made earlier, with its date and the chip it ran on. It says so.

**With the internet off.** Browsers let a site leave a small helper script behind, called a service worker. It sits between the page and the internet. Ours keeps a copy of the pages you have opened. When you're online, you get the new page. When you aren't, you get the copy.

`/demo` asks it to save everything at once, and tells you when it's done. So open it once with Wi-Fi before you go on stage.

Clubs and new grid numbers need the internet. Without it, the grid numbers are the saved ones, with the day they are from.

## Check yourself

1. What does a service worker do?
2. Why does the demo show an old measurement and not a new one?
3. Which parts can't work offline?
