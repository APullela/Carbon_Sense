# Things only the owner can do

Nothing here is urgent, and the site works on your computer without any of it.

## Before anybody else sees it

- [ ] **Ask your 804 Hacks teammates** if it's okay to use the idea and the grid API for Technovation 2027, and how they want to be named on the About page. No names are on the site now.
- [ ] **Try it on a real project of your own.** Scan it, take one fix, and prove it. Write down where you got stuck in `docs/feedback.md`.
- [ ] **Open the site on your phone.** It was only tested in phone-sized windows on a computer, never on a real phone.
- [ ] **Talk to at least five people who write code, and test with at least ten.** The tables are ready in `docs/feedback.md`.

## A button to show me

- [ ] You asked for the "chromatic button" from "dev creates". That site couldn't be found (devcreates.com is an empty page). The buttons now have a rim of colored light that follows the mouse. If you meant another one, paste its link or a screenshot.

## Putting it online

Do this when you decide the site should be public. It's free to start.

1. Go to vercel.com and sign in with your GitHub account.
2. Press **Add New**, then **Project**, and pick `Carbon_Sense`.
3. Where it says **Root Directory**, choose `apps/web`. Leave the switch for files outside that folder on.
4. Press **Deploy** and wait for the address.
5. Open the address on your phone and on your computer.

That's all the site needs. The next three are extras. You add them in Vercel under **Settings**, then **Environment Variables**, and press **Redeploy** afterwards. Never paste a key into a chat, a file in this folder, or GitHub.

| Extra | What it turns on | Name in Vercel | Where it comes from |
|---|---|---|---|
| Clubs | Club pages and shared tickets | `DATABASE_URL` | Make a free database at neon.com and copy its connection address |
| Daily tidy-up | Removes clubs nobody used for a year | `CRON_SECRET` | Any long random words you make up |
| Ask Claude | A fix written by Claude for code our templates can't fix | `ANTHROPIC_API_KEY` | console.anthropic.com. **This costs money**, a few cents for each fix. Set a monthly limit there first |

About Ask Claude: Anthropic keeps what is sent for 30 days with the model we use. The site tells people that before they say yes. It hasn't been tried with a real key, so test it once yourself.

None of this has been tested on Vercel or with a Neon database. The same code was tested on this computer, with a small database of the same kind.

## Check a few of the scanner's finds

Claude sorted 34 finds in well-known code into worth a look, too small and wrong. A person should check some of them, because the site says nobody has yet. The list is in `docs/scanner-on-real-code.md`.

## Looking at shared tickets

Visitors can send a proof for the front page. Nobody else sees it until you say yes.

1. In Vercel, add `OWNER_KEY` the same way as the extras above. Make up at least 16 letters, and keep them to yourself.
2. Open your site's address with `/owner` at the end, and type the same words.
3. Press **Show it** or **Delete it** for each ticket. The page is also where you take one off the front page later.

Without `OWNER_KEY`, tickets wait and none of them show.

## Putting the helper in the npm store

This makes the short command `npx carbonsense` work for everybody.

1. Make a free account at npmjs.com. The name `carbonsense` may already be taken there. Look first.
2. In the terminal, sign in with `npm login`.
3. Ask Claude Code to "get the helper ready for npm". It's marked private now, so it can't be published by accident.
4. After it's published, change `PUBLISHED` to `true` in `apps/web/src/content/helper.ts`.

## Good to ask the teammate who runs the grid API

They are in section 18.5 of `SPEC.md`. The most important one: real readings, so the numbers can stop being estimates.

## For Technovation 2027

Claude found these dates on December 23, 2026, but Technovation's own pages wouldn't open for it. Check every one on their site.

- [ ] **Read the rules about older projects and about using AI.** This idea began at another event, and AI wrote most of the code. Make sure both are allowed and how to say so.

- [ ] Sign up by **March 11, 2027**.
- [ ] Send it in by **May 5, 2027, 5 PM Pacific**.
- [ ] The team writes the description, the reflection and the ethics answers in its own words.
- [ ] Each person on the team can explain one page of `docs/explain/` without help.
