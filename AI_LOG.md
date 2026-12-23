# AI log

| Date | What was asked | What the AI made | What a person changed | How it was checked |
|---|---|---|---|---|
| 2026-12-23 | Build the site in SPEC.md, written for Claude Code (Claude Opus 5.6) | Repo setup and working notes | Nothing yet | Read the list of files before committing |
| 2026-12-23 | Same request | Grid maths, best window, energy maths, proof statistics | Nothing yet | Unit tests with the numbers in the spec. The first proof method called identical code different too often, so it was replaced and tested again |
| 2026-12-23 | Same request | The landing page and the 3D ride | Nothing yet | Looked at screenshots of every stop at 1440 and 390 wide. Frame rate measured in Chrome without a window |
| 2026-12-23 | Same request | The scanner, its fixes, the Lemonade sample and a 60-piece test set | Nothing yet | 30 of 30 found and 0 traps flagged. The AI wrote both the scanner and the test set, so this score is kinder than real life |
| 2026-12-23 | Same request | The helper: measuring, proving, branches, waiting for clean hours | Nothing yet | 21 tests that really run commands. A test caught the measuring script failing now and then when it stopped a program. Fixed, then stopped programs 80 times with no error |
| 2026-12-23 | Same request | Scan, Clean hours, At home, Learn, How we know, About and Privacy pages | Nothing yet | Opened each at 1440 and 390 wide. Went through scan, fix, proof and ticket once with the real helper. Facts were read at their sources and are linked with the date |
| 2026-12-23 | Same request | Clubs, shared tickets, demo mode, offline use, and browser tests for every page | Nothing yet | 15 tests of the club rules, and browser tests in Chrome, Safari's engine and Firefox. They found real mistakes, now fixed: Back forgot your place on the ride, the scanner didn't start offline, the Tab key couldn't reach far-away cards, the GitHub reader could wait forever, and one page was too wide at 320 pixels |
| 2026-12-23 | Same request | Ride polish on phones, small fixes, `docs/explain`, README, steps for going online | Nothing yet | All 111 browser tests and all unit tests. The mouse test clicked invisible buttons instead of the drawn cabins, so it had passed for the wrong reason. It now clicks the wheel itself. The site had also shown a command, `npx carbonsense run`, that nobody could use yet |
