export const PRIVACY: { q: string; a: string }[] = [
  {
    q: 'Does my code go anywhere?',
    a: 'No. The scanner runs in your browser, and the helper runs on your computer. If you type a GitHub project, your browser asks GitHub for it directly. The project’s name also stands in the page’s address, so you can share the link. Like on any website, the server sees that address when the page is opened.',
  },
  {
    q: 'Are there exceptions?',
    a: 'Two, and both start only when you press a button. “Write its gate” can send that one check file to Groq, whose computers run the AI. Groq may keep it for up to 30 days, for errors and abuse. And where fixes written by Claude are switched on, you can send a few lines to Anthropic, who may also keep them for up to 30 days. You see those lines first and have to say yes. If anything looks like a key or a password, we don’t send it. We can miss one, so look yourself too.',
  },
  {
    q: 'What do you know about me?',
    a: 'Nothing we could name you by. There are no accounts, no ads and no tracking, and no cookies. We never ask for your name, age, school, photo or location.',
  },
  {
    q: 'What does my browser remember?',
    a: 'Your last settings, the last project you looked up, how many repeats each project had on the days you looked, which findings you said are fine, your club’s key, and when your club’s meeting began. Until you close the tab it also knows where you were on the first page. The demo page also keeps a copy of itself, so it works with the internet off. All of it stays in this browser. At the end of this page you can see what is there right now, and forget it. Clearing the site data of your browser removes everything.',
  },
  {
    q: 'What is in a ticket?',
    a: 'The kind of fix, the measurements, how often it runs, the type of chip, and the date. It also holds a scrambled name for the fix, so nobody counts it twice. No code and no file names.',
  },
  {
    q: 'What does a club store?',
    a: 'A six-letter code, each member’s color and animal, and their tickets. A club deletes itself after a year without use. Whoever made it can delete it sooner.',
  },
  {
    q: 'Do you limit anything?',
    a: 'Yes. To stop spam, the server counts requests from one internet address for a short while. It scrambles the address first and never writes it down.',
  },
];
