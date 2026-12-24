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

34 finds, and no file skipped. Claude read each one in its place in the code and sorted them. No person has checked that sorting yet.

| Answer                                | How many |
| ------------------------------------- | -------- |
| Worth a look                          | 9        |
| Really there, but too small to matter | 23       |
| Wrong                                 | 2        |

### Worth a look

| Where                                                | What                                                                                    |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Python `pydoc.py:2432`                               | Asks "ready yet?" 100 times a second                                                    |
| Python `ast.py:326`                                  | Builds text one letter at a time                                                        |
| Python `email/quoprimime.py:246`                     | Builds text piece by piece. A comment there says it could be done much more efficiently |
| npm `lib/utils/allow-scripts-writer.js:215`          | Lists the same object again for every package                                           |
| npm `@npmcli/arborist/lib/query-selector-all.js:808` | Goes through every link for every package it compares                                   |
| npm `@npmcli/arborist/lib/tracker.js:64`             | Makes the same search pattern for every key                                             |
| npm `node-gyp/gyp/pylib/gyp/input.py:2580`           | Compares every item to leave out with every item in the list                            |
| npm `node-gyp/gyp/pylib/gyp/__init__.py:38`          | Builds text one letter at a time                                                        |
| npm `node-gyp/gyp/pylib/gyp/xcodeproj_file.py:630`   | Builds a long file piece by piece                                                       |

### Wrong

| Where                       | Why                                         |
| --------------------------- | ------------------------------------------- |
| Python `sre_compile.py:320` | The line can only run once                  |
| npm `jsonparse/bench.js:11` | It's a speed test, so it repeats on purpose |

### Too small to matter

Python: `modulefinder.py:291`, `html/parser.py:149`, `calendar.py:365`, `difflib.py:1008`, `difflib.py:1009`, `email/_header_value_parser.py:2168`, `email/_header_value_parser.py:2379`, `gettext.py:118`, `logging/config.py:387`, `netrc.py:127`, `sre_parse.py:264`, `sre_parse.py:281`, `sre_parse.py:641`, `tarfile.py:1034`, `unittest/mock.py:1239`, `warnings.py:87`.

npm: `@tufjs/models/dist/file.js:145`, `lib/utils/get-workspaces.js:25`, `@npmcli/arborist/lib/query-selector-all.js:800`, `node-gyp/gyp/pylib/gyp/generator/make.py:1222`, `node-gyp/gyp/pylib/gyp/generator/make.py:2609`, `node-gyp/gyp/pylib/gyp/msvs_emulation.py:1146`, `node-gyp/gyp/pylib/packaging/_parser.py:229`.

## What this doesn't tell

- We don't know how much waste it missed. Nobody has a full list of what's in those files.
- We fixed the scanner on the same code we counted here, so on other code it will do worse.
- We didn't measure whether any of these fixes would save energy.
- These are careful, old projects. A school project looks different.

To do it again: `node tools/real.mjs python=/your/python/library npm=/your/npm/folder`
