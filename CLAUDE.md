# CarbonSense

Read SPEC.md first. It says what to build and in what order (section 16).

## Rules that never bend
- Never print, ask for or commit a key. The owner puts keys in `.env.local`.
- Never invent a user, quote, result or number. Sample data says **Sample** next to it.
- The owner is new to the terminal. Give one command at a time and explain it in a few plain words.
- Say plainly what doesn't work and what wasn't tested.

## Working
- Once building, never stop to ask. Unclear: choose, and write it in `DECISIONS.md`. Needs the owner: write it in `NEEDS_OWNER.md` and move on.
- Keep `AI_LOG.md` honest: date, what was asked, what the AI made, how it was checked.

## Pushing
- Commit and push small finished pieces directly to `main`. Repo: https://github.com/APullela/Carbon_Sense (public).
- Before each push, run `npm run check` and read the list of files going up.
- Never push `.env.local`, keys, `node_modules`, build output, personal details or `reference/`.
- Never force push, rewrite history or delete a branch.

## Commands
- `npm run dev`: open the site on this computer
- `npm run check`: run every test
