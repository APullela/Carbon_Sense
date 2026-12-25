# Demo and offline

**Where:** `apps/web/src/components/Demo.tsx` and `apps/web/src/app/sw.js/`

`/demo` is for showing CarbonSense to a room. It has seven slides made from the first page, big enough for the back row. The arrow keys go from one to the next, and a clock at the bottom counts to 1:30.

1. **The problem.** Computers check code after each change, and repeats waste power.
2. **What we read.** 14,303 checks at 44 projects. Point at a circle and it says how many were repeats.
3. **What we found.** 1 in 13 had already passed on the same files.
4. **The gate.** Drag it to the right yourself until it says 0 repeats left.
5. **The AI.** It reads a sample file, says which jobs are safe to skip, and our code checks each word it quoted.
6. **Cleaner hours.** The next 24 hours as a ring. Turn it.
7. **Your project.** Type a project somebody in the room knows. This one needs the internet.

**Start over** puts everything back for the next person. On the gate and the ring the arrow keys move the gate and the ring, so use the **Next** button there after you have touched them.

If somebody asks "does it work for real?", open `/repeats` and type `APullela/Carbon_Sense`. A green light is a repeat that our own gate stopped. Or ask for a project they know, look at it together, and press **Copy a note for the project**. The site writes the note, and a person decides whether to send it. Looking up a new project needs the internet. For the names under **Or try**, every circle above the box and our own project, the page has the answers we read earlier, and shows them with their date when GitHub doesn't reply.

**What in the demo isn't happening right then.** The checks were read on December 23, 2026 and are saved in the site. The AI's answer is a real one from December 24, saved as well. The page says both.

**When everybody tries it at once.** GitHub answers one internet connection 60 times an hour, and one project takes up to 5 of those. On a school's Wi-Fi, about 12 projects use them up. After that the circles still answer from what we saved, and any other project has to wait. `node tools/saved-answers.mjs` reads them all again, in under a minute, if you are signed in to GitHub in the terminal.

**With the internet off.** Browsers let a site leave a small helper script behind, called a service worker. It sits between the page and the internet. Ours keeps a copy of the pages you have opened. When you're online, you get the new page. When you aren't, you get the copy.

`/demo` asks it to save everything at once, and tells you when it's done. So open it once with Wi-Fi before you go on stage.

Clubs and new grid numbers need the internet. Without it, the grid numbers are the saved ones, with the day they are from.

## Check yourself

1. What does a service worker do?
2. What in the demo was read or answered earlier, and how does the page say so?
3. Which slide can't work offline?
