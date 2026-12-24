# Things only the owner can do

Nothing here is urgent, and the site works on your computer without any of it.

**Where things stand, December 24, 2026:** every step of `SPEC.md` that doesn't need you is built, tested and on GitHub. The three things that help most now:

1. Say yes to [the fix for the counting rule](#a-fix-that-needs-your-yes), so the main number is right.
2. Make [the Groq key](#switch-on-the-ai-you-said-youll-make-the-key), so the AI step works and can be scored.
3. Show it to people. No outside person has used it yet, and nothing Claude does can replace that.

## Before anybody else sees it

- [ ] **Ask your 804 Hacks teammates** if it's okay to use the idea and the grid API for Technovation 2027, and how they want to be named on the About page. No names are on the site now.
- [ ] **Try it on a real project of your own.** Scan it, take one fix, and prove it. Write down where you got stuck in `docs/feedback.md`.
- [ ] **Say if you like the new colors and the flat view.** Electric blue, carbon black and acid yellow. If it's too much, or not enough, one sentence is enough.
- [ ] **Ask one person with a GitHub project to put the gate in it.** So far only this project uses it. The finder on `/repeats` shows what the gate stopped.
- [ ] **Open the site on your phone.** It was only tested in phone-sized windows on a computer, never on a real phone. Do this at home, not on a public Wi-Fi:
  1. Start the site with `npm run dev`. It prints a line that starts with **Network:** and an address made of numbers.
  2. Put your phone on the same Wi-Fi, and type that whole address into its browser.
  3. If nothing opens, your Mac may ask whether **node** may accept connections. Press **Allow**.
- [ ] **Open the site once in Safari on your Mac.** The tests run it in Safari's engine, and everything stands and works where it should. But the test tool can't take a true picture of tilted things there, so nobody has looked at the ride in Safari yet. Look if the cards sit inside their frames.
- [ ] **Talk to at least five people who write code, and test with at least ten.** The tables are ready in `docs/feedback.md`.

## The page on GitHub

- [ ] **Choose a license.** There is none now, and without one nobody else may use the code, not even the gate. The usual choice for a project like this is MIT: anybody may use and change it if they keep your name on it. The grid API from your teammates uses MIT too. Ask the team, then tell Claude Code: "Add the MIT license, with these names on it."
- [ ] **Change the line under the project's name.** It still says "Carbon Sense for MacOS". Open the project on GitHub, press the small gear next to **About**, and write what it does. For example: "Finds computer checks that run twice, stops them, and runs the rest when power is cleaner."
- [ ] **Give links a picture.** In the project, open **Settings**, scroll to **Social preview**, and add `docs/pictures/start.jpg`. Then a link to it shows the ride.

## A fix that needs your yes

Our count of repeats has a small mistake. It also counts a check that started before the first one had ended, about 7 of every 100. The right number is about **1 in 13**, not 1 in 12. The change to the counting rule and its tests (`packages/repeats/src`) was stopped by Claude Code's permission check, so it isn't made. The site says so in plain words on `/repeats` and `/how-we-know`.

- [ ] Tell Claude Code: "Fix the counting rule in packages/repeats so the first check has to be over before the second one starts, and count again."

The gate has a similar small gap. When a branch has a pull request and also runs its checks on every push, the gate can take the pull request's pass as proof, although GitHub tested it with main mixed in. Ask for that in the same message.

## Switch on the AI (you said you'll make the key)

Everything for it is built. Without a key the site says the AI is off and uses plain rules instead.

1. Go to console.groq.com, sign in, open **API Keys** and press **Create API Key**. Copy it. Groq shows it once.
2. In VS Code, open the folder `apps/web` and look for `.env.local`. If it isn't there, right-click `apps/web`, choose **New File**, and name it `.env.local`.
3. Write this on one line, with your key after the equals sign, and save. Don't paste the key into a chat or any other file.
   ```
   GROQ_API_KEY=
   ```
4. Stop the site with Ctrl and C, and start it again with `npm run dev`.
5. Open `/repeats`, choose the lemonade stand and press **Write its gate**. It should say "Read by the AI, then checked by our code".
6. Then see how often it's right. This sends 24 made-up checks and takes about a minute:
   ```
   npm run ai
   ```

Groq's site says it keeps nothing by default, except for up to 30 days when it looks into errors or misuse. You can switch that off under **Data Controls**. Its price list says $0.33 for a million pieces of text in and $0.71 out. One check is roughly 2,000 pieces in, so far less than a cent.

**Not tested:** nothing here has talked to the real Groq yet. The tests use a stand-in.

## A button to show me

- [ ] You asked for the "chromatic button" from "dev creates". That site couldn't be found (devcreates.com is an empty page). The buttons now have a rim of colored light that follows the mouse. If you meant another one, paste its link or a screenshot.

## Putting it online

Do this when you decide the site should be public. It's free to start.

1. Go to vercel.com and sign in with your GitHub account.
2. Press **Add New**, then **Project**, and pick `Carbon_Sense`.
3. Where it says **Root Directory**, choose `apps/web`. Leave the switch for files outside that folder on.
4. Press **Deploy** and wait for the address.
5. Open the address on your phone and on your computer.

That's all the site needs. The next ones are extras. You add them in Vercel under **Settings**, then **Environment Variables**, and press **Redeploy** afterwards. Never paste a key into a chat, a file in this folder, or GitHub.

| Extra                    | What it turns on                                         | Name in Vercel      | Where it comes from                                                                                    |
| ------------------------ | -------------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------ |
| Clubs                    | Club pages and shared tickets                            | `DATABASE_URL`      | Make a free database at neon.com and copy its connection address                                       |
| Daily tidy-up            | Removes clubs nobody used for a year                     | `CRON_SECRET`       | Any long random words you make up                                                                      |
| The AI that reads checks | Says which jobs are safe to skip                         | `GROQ_API_KEY`      | The same key as above                                                                                  |
| Ask Claude               | A fix written by Claude for code our templates can't fix | `ANTHROPIC_API_KEY` | console.anthropic.com. **This costs money**, a few cents for each fix. Set a monthly limit there first |

About Ask Claude: Anthropic keeps what is sent for 30 days with the model we use. The site tells people that before they say yes. It hasn't been tried with a real key, so test it once yourself.

None of this has been tested on Vercel or with a Neon database. The same code was tested on this computer, with a small database of the same kind.

## Check a few of the scanner's finds

Claude sorted 80 finds in well-known code into worth a look, too small and wrong. A person should check some of them, because the site says nobody has yet. The list is in `docs/scanner-on-real-code.md`.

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
- [ ] Be ready for the question **"doesn't this exist already?"** The honest answer is half yes. A free tool from 2020 can skip repeats. Only 1 of our 44 projects has it, with that part switched off. Read "Who else works on it" in `docs/problem.md`, and practice the answer in your own words.
- [ ] Each person on the team can explain one page of `docs/explain/` without help.
- [ ] Read [`docs/explain/9-hard-questions.md`](docs/explain/9-hard-questions.md) together, and practice the answers out loud. A plan for the video is in [`docs/video-plan.md`](docs/video-plan.md). It leaves the words to you.
