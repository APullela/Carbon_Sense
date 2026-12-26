# The scanner on code we didn't write

Our 60 test pieces were written by the same hands as the scanner. So on December 23, 2026 we ran it on two well-known projects: the library that comes with Python 3.9.6 (578 files, 274,649 lines) and npm 11.21.3 with the packages inside it (1,172 files, 220,801 lines). Tests inside Python's library were left out.

## What went wrong the first time

It gave 122 finds, and many were wrong:

- It gave up on 5 normal files. A line like `rows = rows.items()` sent it round in circles.
- It called loops wasteful that do their work in the question, such as `while f.read(4096): pass`.
- It took text that starts over on every trip for text that keeps growing.
- It took a walk over a grid for comparing everything with everything.
- It gave one find for every line that adds to the same text.

We fixed these, and each one is now a test in `packages/scan/src/real.test.ts`.

## What it finds now

31 finds, and no file skipped. Claude read each one in its place in the code and sorted them. No person has checked that sorting yet.

| Answer                                | How many |
| ------------------------------------- | -------- |
| Worth a look                          | 8        |
| Really there, but too small to matter | 22       |
| Wrong                                 | 1        |

### Worth a look

| Where                                                | What                                                                                    |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Python `pydoc.py:2432`                               | Asks "ready yet?" 100 times a second                                                    |
| Python `ast.py:326`                                  | Builds text one letter at a time                                                        |
| Python `email/quoprimime.py:246`                     | Builds text piece by piece. A comment there says it could be done much more efficiently |
| npm `@npmcli/arborist/lib/query-selector-all.js:808` | Goes through every link for every package it compares                                   |
| npm `@npmcli/arborist/lib/tracker.js:64`             | Makes the same search pattern for every key                                             |
| npm `node-gyp/gyp/pylib/gyp/input.py:2580`           | Compares every item to leave out with every item in the list                            |
| npm `node-gyp/gyp/pylib/gyp/__init__.py:38`          | Builds text one letter at a time                                                        |
| npm `node-gyp/gyp/pylib/gyp/xcodeproj_file.py:630`   | Builds a long file piece by piece                                                       |

### Wrong

| Where                       | Why                                         |
| --------------------------- | ------------------------------------------- |
| npm `jsonparse/bench.js:11` | It's a speed test, so it repeats on purpose |

### Too small to matter

Python: `modulefinder.py:291`, `html/parser.py:149`, `calendar.py:365`, `difflib.py:1008`, `difflib.py:1009`, `email/_header_value_parser.py:2168`, `email/_header_value_parser.py:2379`, `gettext.py:118`, `logging/config.py:387`, `netrc.py:127`, `sre_parse.py:264`, `sre_parse.py:281`, `sre_parse.py:641`, `tarfile.py:1034`, `unittest/mock.py:1239`, `warnings.py:87`.

npm: `lib/utils/get-workspaces.js:25`, `@npmcli/arborist/lib/query-selector-all.js:800`, `node-gyp/gyp/pylib/gyp/generator/make.py:1222`, `node-gyp/gyp/pylib/gyp/generator/make.py:2609`, `node-gyp/gyp/pylib/gyp/msvs_emulation.py:1146`, `node-gyp/gyp/pylib/packaging/_parser.py:229`.

## Then five projects it had never seen

Those numbers are kind, because we fixed the scanner on the same code we counted. So we froze the rules and ran them **once** on five projects nobody had tuned them for: axios, Django, FastAPI, Mocha and Vite (6,314 files, 907,943 lines, December 23, 2026).

| Answer                                | How many of 48 |
| ------------------------------------- | -------------- |
| Worth a look                          | 10             |
| Really there, but too small to matter | 26             |
| Wrong                                 | 12             |

**One in four was wrong.** One of the wrong ones, in Mocha's `lib/cli/watch-run.js:410`, came with a fix that would have broken the code.

Worth a look: nine settings for automatic checks (four in axios, three in FastAPI, one each in Django and Mocha), where an old check keeps running after a newer one starts, or a check runs for changes that can't matter. And one line of Django, `sqlite3/introspection.py:103`.

Wrong: Django `sites/management.py:47`, `loaddata.py:138`, `base/operations.py:494`, `mysql/base.py:340`, `oracle/creation.py:336`, `sqlite3/base.py:222`, `sql/compiler.py:1936`, `gis/shortcuts.py:10`, and the path filter in `benchmark.yml`. FastAPI `add_latest_release_date.py:31`. Mocha `lib/cli/watch-run.js:410`. Vite `manifest.ts:129`.

We then fixed what caused those 12. The same five projects give 33 finds now, without the wrong ones. That second number is kind again, for the same reason as before. So we tested once more, on other projects. See below.

The biggest lesson: most of what was worth a look in good projects wasn't slow code. It was **automatic checks that run when they don't need to**. That led to the repeat finder. See `docs/problem.md`.

## Five more projects, one day later

On December 24, 2026 we froze the rules again, wrote down five other projects before looking, and ran the scanner **once**, on every file it would read for a visitor: Express, Flask, scikit-learn, Black and webpack. Then we noticed that webpack is on the list of code our rules were tuned on. So it doesn't count, and Rollup took its place, picked before looking as well. That makes 16,198 files and 876,504 lines.

| Answer                                | How many of 35 |
| ------------------------------------- | -------------- |
| Worth a look                          | 5              |
| Really there, but too small to matter | 15             |
| Wrong                                 | 15             |

**We first counted only 2 wrong ones in 17.** We had left out the test folders, but the scanner on the site doesn't. That number stood in this repo for a few minutes, and it was too kind.

Worth a look: Black `docs.yml` and `lint.yml`, where an old check keeps running after a newer push. scikit-learn `lint.yml:48`, which downloads the same packages for every change, and `unit-tests.yml`, which starts for a change in the README too. So does Rollup `pr-artefacts-build.yml`.

Wrong:

- 12 in test folders. Black keeps odd code there for its own tests, such as `while [1, 2]: pass`, in `fmtskip_header_bracket_5402.py`, `fmtskip_paired_header.py` (2) and `preview_redundant_list_parentheses.py` (2). Rollup does too, in `compact-do-while` (2) and in five folders called `force-exit`. Those five wait for `2 ** 24` milliseconds, more than four hours, and we read that as no time at all.
- scikit-learn `utils/_testing.py:692`, a line that only runs once.
- scikit-learn `cuda-ci.yml`, which only starts when somebody adds a label, so a new push never starts it twice. **Our fix could have stopped a test that somebody wanted.**
- scikit-learn `check-changelog.yml`, which looks at the changed files by itself.

Too small: Black `trans.py:1913`. Rollup `test/watch/index.js:309`, `:3557` and `:3640`. scikit-learn `plot_out_of_core_classification.py:310`, `plot_quantile_regression.py:124`, `:128`, `:186` and `:190`, `_openml.py:346`, `_validation.py:894`, `_testing.py:704`, `validation.py:2854`, `check-changelog.yml` (it keeps old runs going) and `lint.yml:7`.

We then fixed what caused the 15.

## A third time, with everything included

The same evening we froze the rules at commit `b49044c`, wrote down five more projects before looking, and ran it **once**, test folders and all: Celery, Koa, pandas, Prettier and pytest (8,472 files, 1,219,439 lines).

| Answer                                | How many of 49 |
| ------------------------------------- | -------------- |
| Worth a look                          | 13             |
| Really there, but too small to matter | 27             |
| Wrong                                 | 9              |

Worth a look:

- Celery `docker.yml` and `python-package.yml`, where an old check keeps running after a newer push.
- Koa `node.js.yml`, which downloads the same packages again in three jobs, keeps old checks running, and starts for a change in the README too.
- pandas `io/clipboard/__init__.py:715` and `:737`, which look at the clipboard a hundred times a second, for as long as it takes.
- Prettier `dev-test.yml` and `prod-test.yml`, which start for a change in the README too, and `language-markdown/utilities.js:85`, which makes the same search pattern again for every word.
- pytest `python.py:1051`, which makes a set of all names again for every double name.

Wrong:

- Celery `session.py:128` changes tables, and each change needs its own statement. `testing/manager.py:230` asks until the answer is zero, so the answer does change.
- pandas `misc.py:72` draws a picture for every pair. `arrow_parser_wrapper.py:120` only happens once, at the end.
- Prettier has three timers in test data, and `lint.yml` checks the docs, so it has to run for them.
- pytest `tmpdir.py:186` only happens at the tenth try.

Too small: 16 loops in Celery that wait for something in a test or at the end, `prefork.py:237` among them. pandas `clipboard/__init__.py:457`, `pandas_website.py:146`, `unassign_inactive.py:136`, `base_parser.py:772`, `html.py:646`, `managers.py:381`, `style.py:1292` and `validate_min_versions_in_sync.py:214`. pytest `pytester.py:1661`, `monkeypatch.py:73` and `raises.py:1378`.

We fixed what caused the nine, and test files are left out completely now, because in ten projects not one find in a test was worth a look. The same five projects give 23 finds today, and the 13 good ones are all still there. That number is kind, as always, because we tuned on these files.

Express and Flask had no finds at all, and we can't tell whether they are clean or the scanner missed something.

## Then the kind of project we made it for

All of those are careful, old projects. A school project looks different, so on December 25, 2026 we tried some. We wrote down how to pick before looking: on GitHub, the 12 projects with the most stars for each of the topics `school-project` and `student-project`, in Python, JavaScript and TypeScript, up to 30 MB. That makes 63 projects, 5,126 files and 1,899,611 lines. We don't name them, because they belong to people who are learning.

| Answer                                | How many of 117 |
| ------------------------------------- | --------------- |
| Worth a look                          | 41              |
| Really there, but too small to matter | 24              |
| Wrong                                 | 52              |

**Nearly half were wrong, much worse than on the large projects.** Why:

- 23 were in copies of libraries, such as jQuery UI, in folders called `static` or `plugins`. 1,398 of the 5,126 files were copies like that, with 72% of all lines. You can't tidy those, because the next update undoes it.
- 8 were in loops that ask a person to type something. Such a loop is as slow as the person.
- 7 waited for something, but gave up by themselves after some seconds.
- 14 had other causes: addresses that each have to be asked, two log settings that change nothing, two checks that read the README too, and a few more.

20 of the 41 good ones came from one project. It asks its database again for every student, teacher and subject.

We fixed what caused 46 of the 52. The other 6 still show. Without those, the same projects give 70 finds, and all 41 good ones are still there.

## And once more, on hackathon projects

We froze the rules again at commit `1c791d5`, picked in the same way for the topic `hackathon-project`, the 20 with the most stars for each language, and ran it **once**: 45 projects, 2,363 files, 252,102 lines.

| Answer                                | How many of 28 |
| ------------------------------------- | -------------- |
| Worth a look                          | 9              |
| Really there, but too small to matter | 13             |
| Wrong                                 | 6              |

Worth a look: seven settings for automatic checks in three projects, one shop that asks its database once for every item in an order, and one server that writes every debug message to a file.

Wrong: six times the same thing, in two projects. Each picture lives at an address of its own, and the program has to ask for that address first. We fixed that too, so 22 are left.

Nearly half are too small to matter. In most of the 45 projects it found nothing, and we don't know what it missed there. Claude sorted all of these, and no person has checked it.

## Java

Many school projects are written in Java, and until December 25, 2026 the scanner couldn't read a line of it. Now it knows 6 of its 13 patterns there: loops that never rest, numbers that a method works out again and again, questions to the web or a database for each row, search patterns made again on every trip, and text built piece by piece while a file is read. It doesn't write fixes for Java. In workflow files it also sees Maven and Gradle download everything again, and there it has a fix.

We wrote the Java rules before looking at any project, and then ran them **once** on small Java projects from GitHub: seven searches such as "school project", "apcsa" and "hackathon", and from each up to 14 of those changed last. That's 93 projects, 7,927 files and 794,046 lines.

| Answer                                | How many of 32 |
| ------------------------------------- | -------------- |
| Worth a look                          | 16             |
| Really there, but too small to matter | 14             |
| Wrong                                 | 2              |

Worth a look: a game that asks 200 times a second whether somebody has clicked, mail programs that build a whole message line by line, and school apps that ask their database again for every teacher, driver or trip.

Wrong: an example that shows on purpose how a waiting loop works, and a reminder that is saved right after its own message goes out.

14 of the 32 came from two projects. In 81 of the 93 it found nothing, and we don't know what it missed there. Claude sorted these too, and no person has checked it.

Later that day it learned to follow a loop into a method of the same file, and to see a `fib` that works the same numbers out over and over. On the same 93 projects, and the few Java files in our other samples, that gave 12 more finds. Claude read them, and none was wrong.

## Notebooks aren't worth it

Many school projects are Jupyter notebooks, which the scanner doesn't read. On December 25, 2026 we took the code out of 2,033 notebooks from 92 small projects and tried it on that. It gave 51 finds. 22 were "a truck to carry one letter" on pandas and similar libraries, which a notebook is made for, and 17 compared lists, of which 12 only looked for a letter in the alphabet. So we left notebooks out, and fixed the alphabet: a loop over 100 or fewer known things no longer counts as comparing everything with everything.

## Do its fixes break the file?

On December 24, 2026 we let it write every fix it could in 13,674 files: the workflow files of the 44 projects we counted, Python's library, a few Python packages, and everything in this site's own `node_modules`. It wrote 122 fixes, 103 of them for workflow files. **All of them could still be read as code afterwards, and the find was gone.** For the 103 workflow files we also asked [actionlint](https://github.com/rhysd/actionlint), a free tool that knows GitHub's own rules, before and after each fix. It found nothing new. We didn't run any of that code, so this doesn't say that it still does the right thing.

Claude then read the 23 fixes outside the workflow files. Four were bad ideas, and are gone now:

- Two loops only tried a few times and then gave up by themselves. That isn't waste.
- Two loops looked a thousand times a second, to pass messages between two programs. Our fix made them wait a whole second. Now it never waits more than a hundred times longer than before.

On December 25 we did the same with the small projects below. It wrote 169 fixes, 126 of them for workflow files, and all of them could still be read afterwards. Claude read the other 43. **But 29 changed how long a loop waits, and at least 4 of those would have made a program worse:** a terminal that shows its text a second late, a selection that scrolls in jerks, a message that's sent less often, and a sum that uses the same number twice. So it now waits only ten times longer, up to a second. It leaves timers that move or send something alone, and doesn't touch a pause whose number stands in the loop twice.

Two of the workflow fixes would have stopped the check. The packages were listed in a folder such as `backend`, the job worked in that folder, and our line named the file as if it lay at the top. GitHub's step for that ends with an error when the file isn't there. Now the scanner works out the folder, and writes nothing when it can't. In all 37 fixes of this kind for those projects, the file is where the line says.

One more got a line that stops old runs, although other workflows call it. All its copies would have had the same name there, and could have stopped each other. We leave such a workflow as it is now, and only point at it.

**One fix would have broken a program, and this check missed it.** In a Python file that begins with a function, the helper wrote the line that remembers answers above the line that imports it. Python can read such a file, but it stops when the file runs. We found it later the same day, by comparing what the helper writes with what git makes of the downloaded patch. The two have to match now.

## Does the program still say the same?

Being readable isn't enough. So we wrote 80 small programs with awkward but ordinary code, such as text that may be broken inside a `try`, two things on one line, or a list that a helper function changes in secret. A test runs each one before and after its fix and compares every answer, errors included. They are in `packages/scan/src/programs.ts`.

**The first time, the fixes changed what 41 of the 80 did, or stopped them from starting.** That was on December 24, 2026. Now 79 give the same answers. When the scanner can't be sure, there is no fix, and the find still shows.

One still goes wrong: a list that can only be read once. The code looks the same as for any other list, so no rule can see it.

On the 16,417 real files from the part above, none of the 19 fixes was lost. Four finds went away, and all four were wrong: that loop runs again because its list has changed.

We thought of the 80 ourselves, so there are surely shapes we didn't think of. That's why the last step is always the same: run your project's own tests, and prove the fix.

## What it missed

We can't know everything it misses. But on December 25, 2026 we looked for one kind. In the 108 student and hackathon projects, a plain word search for questions to a database or a server inside a loop gave 143 lines that the scanner had said nothing about. Claude read them. Most were fine, such as a search in the program's own list. **13 were real misses**, nearly all of them questions to a database, written in a way that the scanner didn't know.

It knows most of those ways now, and finds 10 more in two of the projects. Since the same day, several questions in one loop count as one find. So that evening it gave 69 for the 63 student projects, where the table above says 117. It didn't see a question that hides in a function of its own, or a loop that saves things one by one in Django. It learned both later that day.

The same day it learned to see a file that is opened and read again on every trip round a loop, like `pd.read_csv("people.csv")` inside `for`. We wrote such pieces ourselves and it finds them. In 14,992 real Python and JavaScript files it finds none. So it gives no false alarms there, but we also haven't seen it help anyone yet.

Then we wrote 52 short pieces the way somebody writes who is learning, each with waste in it. The scanner missed 23 of them. It knows 17 more ways now: a request inside `[... for city in cities]`, Flask, Firebase and Supabase questions, a trained model that is loaded again for every question, a game without a clock, `s = s + x`, `innerHTML +=`, looking for doubles in half of the pairs, and a loop that calls a function in the same file, when that function does the asking. It still misses a search such as `grades.find(...)` inside a loop, and most slow ways of using a pandas table. It does see a table that is copied whole for every new row, as in `df = pd.concat([df, row])`. That rule found nothing in the 374 projects we tried it on, so we only know that it works on our own examples.

In the 63 student projects that made 78 finds instead of 64. All but one of the new ones are in two projects that ask Supabase once for every row. To check for false alarms we also ran it on 98 small projects it had never seen (3,124 files, six topics such as `college-project` and `pygame`). It gave 107 finds. Claude read them: at least 6 were wrong, and 4 more were right but had the wrong name, because `session.get` can be a database as well as the web. We fixed those causes. Then it learned to look into functions, which gave 122 there, and into functions in other files, which gives 148 today.

On the same morning it learned what waste looks like when a loop isn't in sight: a trained model or a table that is loaded again for every visitor of a Flask page, or again after every click in Streamlit, and a React effect that asks the server without an end. We wrote those examples ourselves.

Then we took 108 more small projects (3,772 files, topics such as `streamlit`, `discord-bot` and `react-hooks`). It gave 172 finds. Claude read all of those that weren't questions to a database, and a sample of those that were. The largest mistake wasn't in one project. **"A truck to carry one letter" was nearly always wrong**: it told data projects to do without pandas, although other libraries there need it anyway. In our 314 student projects that rule gave 18 finds, and now it gives 3. We also fixed five smaller mistakes, such as a list of addresses where the first answer is enough. Today it gives 183 finds on the 108 projects.

## 60 projects picked by chance

We froze the rules once more, at commit `668d691`, and picked 60 projects by chance out of 230 it had never seen, from eight topics such as `hackathon`, `school-project` and `telegram-bot`. They have 5,435 files with 1,562,549 lines. It ran **once** and gave 486 finds, but 290 of them were in two very large projects. So we took up to five finds from each project by chance, 93 in all, and Claude read each one with the code around it.

| Answer                                | How many of 93 |
| ------------------------------------- | -------------- |
| Worth a look                          | 23             |
| Really there, but too small to matter | 57             |
| Wrong                                 | 13             |

About one in seven was wrong, and more than half were too small to matter. In 32 of the 60 projects it found nothing. No person has checked how Claude sorted them.

The 13 had 12 causes: a program that tries again after a mistake, the best partner for each thing, a queue that is taken one at a time, a different website on every trip, a file stream in Java, an answer that was handed over already, the last row of a table, a list that is called `objects`, a search for a free name, a dictionary that is called `session`, several services that say the same, and a set that differs each time. We fixed all of them, and each is a test now. We also stopped it from showing loops that look up to 25 times a second and give up after some seconds, because that costs next to nothing. That left 447 finds, and none of the 23 that are worth a look was lost.

Then it learned to follow an `import` line to a function in another file of the same project. In the 374 projects we had tried by then, that gave 76 more finds. Claude read all of them. 70 really ask once for each row, though many only have a few rows to go through. Six were wrong to show: one waited for somebody to press a button, and five sent messages or fetched files one at a time, which can't be done together. Those six are gone. The 60 projects give 478 finds now.

## 60 more

All of that was new code, so on the same day we froze the rules at commit `7075a2b` and did it again, with 60 other projects picked by chance out of 489, from eight topics such as `flask`, `expense tracker` and `chat app`. They have 5,145 files with 815,166 lines. It ran **once** and gave 264 finds. Up to five from each project makes 91, and Claude read each one.

| Answer                                | How many of 91 |
| ------------------------------------- | -------------- |
| Worth a look                          | 16             |
| Really there, but too small to matter | 58             |
| Wrong                                 | 17             |

That isn't better than the round before, and both are small samples. In 32 of the 60 projects it found nothing.

What was wrong this time: pictures that are all fetched at once, a copy made for each listener, a message to each webhook or phone, a wait that gives up, a clock that only runs next to some work, reading page after page, work that is already in groups of fifty, a list of two known things, a prompt that gets one more line for each new try, and a comparison that needs every pair. We fixed 16 of the 17, and each cause has a test. The one that's left sends a message to one phone at a time. None of the 16 that are worth a look was lost.

It also showed how to sort the list. 13 of the 58 small finds were in files that somebody starts by hand now and then, such as `seed.ts` or `scripts/`, and none of the 16 good ones was. So those files move down until you say how often they run. A check on GitHub that keeps old runs going was worth fixing all 9 times, so it moves up. Of the 7 database finds that were worth a look 6 only read, and about half of the small ones write, which often has to happen row by row. So reading comes first. And the first ten are no longer ten of the same kind when there are others.

## A third 60

In the afternoon of the same day we froze the rules at commit `1b70801` and took 60 other projects by chance out of 665, from eight topics such as `habit tracker`, `bookstore` and `django`. They have 3,666 files with 423,243 lines. It ran **once** and gave 74 finds, 30 of them in one project. Up to five from each makes 47.

| Answer                                | How many of 47 |
| ------------------------------------- | -------------- |
| Worth a look                          | 18             |
| Really there, but too small to matter | 17             |
| Wrong                                 | 12             |

More of them are worth a look than before, and more are wrong too. In 40 of the 60 projects it found nothing.

Seven of the 12 are fixed, each with a test: a job that has to be claimed before somebody else takes it (twice), the lines of a conversation, a map service that wants one question at a time, a class out of a package that looks like a table, a list that is shuffled anew each time, and a file that somebody picked on their phone. The other five are in scripts that somebody starts by hand: they fetch many different pages or files, empty one table after another, or test how much a server can take. A rule for those would only fit those five. None of the 18 was lost, and in the 434 small projects from before no find changed.

**Then we looked at what it had missed there.** A plain word search for questions to a database or a server inside loops gave 269 lines it had said nothing about. Many are fine: work that is already in groups, a few known things, libraries, scripts. What it did miss was nearly all of one kind: Django rows that are created or saved one by one. It sees those now. In all 494 projects we have here that gave 25 more finds. Claude read 16 of them, and all 16 really save one row at a time, though often only a few rows. The other 9 were in migrations, tests and scripts. Three of those were in a file called `tests.py`, and the scanner now knows that such a file is a test.

**One more mistake was in plain sight.** In two of the 60 projects it gave advice about GitHub checks in a folder further down, such as `shop/.github/workflows/`. GitHub never runs those. When the scanner knows that it has one whole project, it leaves such files out now and says why. In the 494 projects that took away 4 finds and nothing else.

## A fourth 60

Later that afternoon we froze the rules at commit `c427061` and took 60 other projects by chance out of 622, from eight topics such as `inventory management`, `fastapi` and `portfolio website`. They have 2,478 files with 385,515 lines. It ran **once** and gave 132 finds. Up to five from each makes 66.

| Answer                                | How many of 66 |
| ------------------------------------- | -------------- |
| Worth a look                          | 17             |
| Really there, but too small to matter | 38             |
| Wrong                                 | 11             |

The four rounds together said that 53 of 297 finds are wrong, and that more than half are too small to matter. The number had hardly moved from round to round, because each new set of projects brings mistakes of its own. In 40 of these 60 projects it found nothing.

Nine of the 11 are fixed, each with a test. Two of them were the same: it told a check that runs once a week to keep its packages, but GitHub throws away what nobody used for 7 days. The others were an empty checksum for each folder, a wait that ends when another job is done, folders made one inside the other, a loop where every trip asks another table (twice), work that only happens for the one field with a certain name, and a script called `smoke-test.js`. The two that are left fetch a different file for every day, and send a message to each webhook. None of the 17 was lost. Six of the small ones were in folders such as `evals/`, so finds there move down in the list too, like those in `scripts/`. In the 561 projects we have here, 11 finds went away. Claude read each one: 10 were wrong, and one was real but too small to matter.

**What it had missed there.** The same word search as last time gave 381 lines. Nearly all are fine, because they look something up in a list the program already has. Three kinds were real misses: a question inside a Prisma transaction (`tx.product.findFirst`), a private connection such as `self._db`, and a Mongoose question with more words behind it, such as `User.find(…).select(…)`. It sees those now. In the 561 projects that gave 30 more finds. Claude read all of them: 29 really ask or save once for each row, though often only a few rows, and one went through a short list of tables. That one is gone, and so is an older find of the same kind. Four finds of loops that wait for something but give up after a few seconds are gone too.

## A fifth 60, the newest round

In the night to December 26 we froze the rules at commit `bddc616` and took 60 other projects by chance out of 638, from eight topics such as `hospital management`, `quiz app` and `food delivery`. They have 2,964 files with 455,274 lines. It ran **once** and gave 75 finds. Up to five from each makes 60.

| Answer                                | How many of 60 |
| ------------------------------------- | -------------- |
| Worth a look                          | 19             |
| Really there, but too small to matter | 33             |
| Wrong                                 | 8              |

**The five rounds together say: 61 of 357 finds are wrong, about one in six, and more than half are too small to matter.** That's the honest guess for your code. This round was a little better than the others, but 60 finds are too few to say that the scanner is. In 35 of these 60 projects it found nothing.

All eight are fixed, each with a test: a booking that has to be claimed before somebody else takes it, two load tests that go through a few known sizes, two tests called `test.js` and `test-login.js`, an answer to each message, a wait that ends with the whole program, and a table that compares two words letter by letter. None of the 19 was lost. In the 614 small projects we have here 13 finds went away. Claude read each one, and all are tests, messages, uploads or mistakes.

**What it had missed there.** The same word search gave 126 lines. Most are fine, but some ways to ask were new to it: a client called `API`, a repository in TypeScript, `db.scalars` in SQLAlchemy, Drizzle, Supabase under another name, counting in Firestore, a function of the project's own that takes SQL, and Spring's `jdbcTemplate`. It sees those now. That gave 57 more finds in the 614 projects, and Claude read all of them. 52 really ask or save once for each row, though often only a few rows. Five were wrong: files of changes to the tables, which have to run in turn, a mark that's set right after its own message went out, and a payment that has to be locked first. Those five are gone, and so are two older finds of the first kind. In 186 small Java projects it finds 3 more, and all 3 are true.

## Are its fixes safe?

On December 26 we applied every fix it wrote for our 614 small projects, 207 of them, to copies. Every file could still be read by the computer. That only says the fix is spelled right, so an AI also read the 41 that change code. Five would have made the program worse:

- Four put a longer pause into a loop that passes something on, such as a terminal or the mouse. Ten times fewer looks would have meant ten times less data. It still finds those loops, but no longer writes that fix.
- One turned down a logger whose outputs pick their own level. It no longer finds that one at all.

The other 166 are in GitHub Actions files, and they add only what they say. We didn't run any of those programs.

## What this doesn't tell

- We only looked for one kind of miss. Nobody has a full list of what's in those files.
- We fixed the scanner on the same code we counted here, so on other code it will do worse.
- We didn't measure whether any of these fixes would save energy.
- It doesn't read JavaScript inside HTML pages, or notebooks, and the page says so. We tried both on December 26 with the small projects we have here. 822 pages gave 4 finds, 2 of them worth a look, and 74 notebooks gave none.

To do it again: `node tools/real.mjs python=/your/python/library npm=/your/npm/folder`
