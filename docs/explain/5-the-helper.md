# The helper

**Where:** `packages/helper/`

A website isn't allowed to run programs on your computer, and that's good. So measuring needs a small program that you start yourself. That's the helper. It opens the same Scan page, but from your own computer.

**Keeping it safe:**

- It only listens on your own computer (`127.0.0.1`). Nobody else on the Wi-Fi can reach it.
- Each time it starts it makes a long random word, a token. Only the page it opened knows that word. Another website that tries to talk to the helper is refused.
- It shows you the exact command and folder, and waits until you say yes. It only runs what you typed or what your project's `package.json` lists.
- It never runs anything with `sudo`.
- When you keep a fix, it goes on a new branch in git. Your open files and your main branch stay as they are.
- A fix only knows line numbers. If a file changed after the scan, the helper says so and asks you to scan again.

**Waiting for clean hours.** `run --by 8am --for 3h -- npm run train` looks up the best start before 8 AM, keeps a Mac awake with a built-in tool called `caffeinate`, runs the command, and says how much energy it used.

## Check yourself

1. Why can't the website measure your code by itself?
2. What stops a different website from telling the helper to run something?
3. Where does an accepted fix go, and why not straight into your files?
