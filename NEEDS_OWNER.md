# Things only the owner can do

Nothing here is urgent, and the site works on your computer without any of it.

**Where things stand, December 25, 2026:** every step of `SPEC.md` that doesn't need you is built, tested and on GitHub. The two things that help most now:

1. [Try the AI](#try-the-ai-your-key-is-in-place) once with your key, and score it.
2. Show it to people. No outside person has used it yet, and nothing Claude does can replace that.

## The moving pieces from ReactDrops aren't on GitHub

The moving main button, the living map lines, the rings on the About page, the enamel pin, the flying stickers on the clubs page, the logo badge at the end of the pages, the fan of cards, the ribbed glass on the About page, the water on the privacy page, the small hills and the balls on the 404 page come from ReactDrops and work on this computer. Their license allows using it in a website, also a free or paid one. But it says you may not publish or share the source code as something others can reuse, and a public repo with an MIT license comes close to that. It doesn't say clearly that this is allowed, so Claude didn't push it.

- The code is only on this computer, in `apps/web/src/lab/`. **Keep a copy.** If it's gone, get it again with `npx shadcn@latest add https://reactdrops.dev/r/chromatic-button.json` in an empty folder and copy the files there. The others are called `topographic-flow`, `enamel-badge`, `refracted-text`, `shape-physics`, `fan-gallery`, `fluid-ripples`, `radial-echo`, `depth-field`, `fractal-glass` and `topographic-terrain`; each has its own folder in there. From `refracted-text.css` we took out the two built-in fonts, because our site blocks fonts of that kind.
- Whoever copies the repo from GitHub sees plain stand-ins instead: a still button, still map lines, a picture of the logo badge, a plain row of cards, and no pin, water, hills or balls. A site that is built from GitHub, for example by Vercel, would show those too.
- [ ] **Ask ReactDrops in writing** if the code of these pieces may be in your public repo. If they say yes, take the line `apps/web/src/lab/` out of `.gitignore`, keep the license text in every file, and say in the README that this folder isn't under the MIT license.

## Before anybody else sees it

- [ ] **Try it on a real project of your own.** Scan it, take one fix, and prove it. Write down where you got stuck in `docs/feedback.md`.
- [ ] **Say if the first page looks right now.** It has the shape of your video in our old colors, with clean wipes between the parts, the wide titles, the leaning road, the cards, the signs and the Flat view button. The old designs are still in the project's history on GitHub, so nothing is lost.
- [ ] **Ask one person with a GitHub project to put the gate in it.** So far only this project uses it. The best one to ask is somebody whose changes go in through pull requests. At 750 small projects, 1 in 13 checks was a repeat. The finder on `/repeats` shows what the gate stopped.
- [ ] **Open the site on your phone.** It was only tested in phone-sized windows on a computer, never on a real phone. Do this at home, not on a public Wi-Fi:
  1. Start the site with `npm run dev`. It prints a line that starts with **Network:** and an address made of numbers.
  2. Put your phone on the same Wi-Fi, and type that whole address into its browser.
  3. If nothing opens, your Mac may ask whether **node** may accept connections. Press **Allow**.
- [ ] **Open the site once in Safari on your Mac.** The tests run it in Safari's engine and everything works there, but nobody has looked at it in the real Safari. Scroll slowly down the first page. The words have to lie on the page like in Chrome, and the names have to stay under their circles.
- [ ] **Translate the site once in Chrome.** Click the page with the right mouse button and pick **Translate**. On December 25 we found that a translated page broke, and fixed it, but only tried it with a script that does the same thing. Look up a project and scan Lemonade while it's translated.
- [ ] **Open it on a Windows computer**, if somebody you know has one. The names have to stand right under their circles. GitHub starts the helper on a Windows computer of its own after changes, and that works, except for measuring. But nobody has looked at the page there.
- [ ] **Talk to at least five people who write code, and test with at least ten.** The tables are ready in `docs/feedback.md`.

## The page on GitHub

- [ ] **Change the line under the project's name.** It still says "Carbon Sense for MacOS". Open the project on GitHub, press the small gear next to **About**, and write what it does. For example: "Finds computer checks that run twice, stops them, and runs the rest when power is cleaner."
- [ ] **Give links a picture.** In the project, open **Settings**, scroll to **Social preview**, and add `docs/pictures/start.jpg`. Then a link to it shows the first page.

## A small gap in the gate

When a branch has a pull request and also runs its checks on every push, the gate can take the pull request's pass as proof, although GitHub tested it with main mixed in. In 239 of 240 merges we looked up at well-known projects, and in 118 of 124 at small ones, the change already had all of main in it, so that made no difference.

- [ ] If you want it closed, tell Claude Code: "Close the pull request gap in gate/gate.mjs."

## Try the AI (your key is in place)

The key is in `apps/web/.env.local`, and only there. Nobody has scored the AI yet, so do this once:

1. If the site was already running when you added the key, stop it with Ctrl and C, and start it again with `npm run dev`.
2. Open `/repeats`, choose the lemonade stand and press **Write its gate**. It should say "The AI read this" above the file.
3. Then see how often it's right. This sends 24 made-up checks to Groq with your key and takes about a minute:
   ```
   npm run ai
   ```

Groq's site says it keeps nothing by default, except for up to 30 days when it looks into errors or misuse. You can switch that off under **Data Controls**. Its price list says $0.33 for a million pieces of text in and $0.71 out. One check is roughly 2,000 pieces in, so far less than a cent.

**Not tested on purpose yet.** On December 24 one browser test used your key by accident and most likely sent Groq one made-up check from the tests. The tests can't see your keys any more. Later that day Claude pressed **Write its gate** once by mistake while taking pictures, and that sent the made-up lemonade check to Groq with your key. It answered the way we'd expect for all three jobs. In the evening Claude pressed it once more on purpose, with the same made-up check, to see the new picture of the file. That's two tries, not a score.

## A button to show me

- [ ] You asked for the chromatic button "from procreate dev reacts". The closest thing we found is the free **Specular Button** from React Bits. The buttons now work like it: a dark button, and a streak of light on its edge that follows the mouse, split into orange, white and green. It's our own code, because the original starts a graphics program for each button, and browsers only allow about 16 on a page. If you meant another one, paste its link or a screenshot.

## Putting it online

Do this when you decide the site should be public. It's free to start.

1. Go to vercel.com and sign in with your GitHub account.
2. Press **Add New**, then **Project**, and pick `Carbon_Sense`.
3. Where it says **Root Directory**, choose `apps/web`. Leave the switch for files outside that folder on.
4. Change nothing else. Press **Deploy** and wait for the address.
5. Open the address on your phone and on your computer.

That's all the site needs. The next ones are extras. You add them in Vercel under **Settings**, then **Environment Variables**, and press **Redeploy** afterwards. Never paste a key into a chat, a file in this folder, or GitHub.

| Extra                    | What it turns on                                         | Name in Vercel      | Where it comes from                                                                                    |
| ------------------------ | -------------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------ |
| Clubs                    | Club pages and shared tickets                            | `DATABASE_URL`      | Make a free database at neon.com and copy its connection address                                       |
| Daily tidy-up            | Removes clubs nobody used for a year                     | `CRON_SECRET`       | Any long random words you make up                                                                      |
| The AI that reads checks | Says which jobs are safe to skip                         | `GROQ_API_KEY`      | The same key as in `.env.local`                                                                        |
| Ask Claude               | A fix written by Claude for code our templates can't fix | `ANTHROPIC_API_KEY` | console.anthropic.com. **This costs money**, a few cents for each fix. Set a monthly limit there first |

About Ask Claude: Anthropic keeps what is sent for 30 days with the model we use. The site tells people that before they say yes. It hasn't been tried with a real key, so test it once yourself.

The site was built from a clean copy, starting in `apps/web`, the way Vercel does it. Vercel itself and a Neon database haven't been tried. The database code was tested on this computer, with a small database of the same kind.

## Check a few of the scanner's finds

Claude sorted all the finds in well-known code into worth a look, too small and wrong. A person should check some of them, because the site says nobody has yet. The list is in `docs/scanner-on-real-code.md`.

## Looking at shared tickets

Visitors can show a proof to everybody, on the Clubs page. Nobody else sees it until you say yes.

1. In Vercel, add `OWNER_KEY` the same way as the extras above. Make up at least 16 letters, and keep them to yourself.
2. Open your site's address with `/owner` at the end, and type the same words.
3. Press **Show it** or **Delete it** for each ticket. The page is also where you take one off again later.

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
