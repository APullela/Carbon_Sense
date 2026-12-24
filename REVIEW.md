# Review

On December 23, 2026 a fresh Claude, which hadn't built the site, went through it and looked for what was wrong. It found 29 things. This says what was done about each one. No person outside the project has reviewed it yet.

| # | What was wrong | What was done |
|---|---|---|
| 1 | Three kinds of fixes could change what the code does, for example by sharing one list between rounds of a loop | A fix is only offered when the value is just looked at. Open files are never moved. 11 new tests |
| 2 | One odd file stopped the whole scan | Each file is read by itself. Files we can't read are named on the page |
| 3 | "Let your computer wait" ran in the CarbonSense folder, not in yours | The command has `--in` and the folder now, and prints which folder it uses |
| 4 | Games and typing effects were called wasteful loops | A loop that draws, prints or moves something is left alone |
| 5 | Anybody can put made-up numbers on the front page | They say "Shared by a visitor. We didn't check it." Impossible numbers are refused. **There is still no page for approving them.** The owner can delete them in the database |
| 6 | With several fixes, the ticket named only one, and quoted an answer nobody gave | It says how many were measured together, can't be shared then, and says when the number of runs is our guess |
| 7 | The key finder missed common names such as `DB_PASSWORD` | It knows more names, and the page says it can miss one. 15 tests |
| 8 | Four pages gave four answers to "when?" | One rule everywhere: under 5% cleaner means now is about as good |
| 9 | The fuel mix looked live but never changes | It says "on a typical day", and How we know explains it |
| 10 | The first visitor after a quiet time kept old numbers | The page asks again up to three times. With numbers over a day old it gives no advice |
| 11 | The How we know box opened at the bottom | It opens at the heading |
| 12 | On the ride, what you turn and the answer were on different screens | The answer is on the same card |
| 13 | One person could fill a club | Joins are limited, and the maker can remove a member |
| 14 | Short windows hid the headline behind the menu | The first stop shrinks to fit. Looked at in 1366×625, 960×600, 720×450 and 820×1180 |
| 15 | A click on "Hold to accept" did nothing | It says to keep holding |
| 16 | "Prove a fix" led to a page that didn't mention proving | The Scan page lists the three steps and the Node version |
| 17 | Looking at a folder could start a program from its git settings | Those two settings are switched off |
| 18 | A big file looked frozen | The slow step is fixed, and files over half a megabyte are skipped by name |
| 19 | The menu marked the wrong stop | At Proved and How it works nothing is marked. "Scan" is still marked at Wasted, because that's where its link belongs |
| 20 | Learn, How we know and Demo were hard to find | They are in the phone menu and in the footer |
| 21 | Colors showed an hour's rank, not its number | Color follows the grams, also in the legend |
| 22 | "Right now" could be over an hour old | Every new hour is asked for by itself |
| 23 | Things cover each other on the ride | The train's sign now hangs in front of the loops, and the boards at the data centers stand on their roofs. Big words can still cover a corner of what's far behind them |
| 24 | Proved promised "a ticket like this" and showed none | It shows our sample's real measurement, marked Sample |
| 25 | Three odd sentences on About and How we know | Rewritten |
| 26 | One sample fix still sorted a list every time | The sorting moves with it |
| 27 | "Never runs commands with sudo" was too strong | It says "refuses commands that say sudo" |
| 28 | "Fixes ready" had the color of a warning | It has a calm color |
| 29 | A weak check on the server's list of rules | Fixed |
