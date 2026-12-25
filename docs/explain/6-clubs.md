# Clubs

**Where:** `apps/web/src/lib/server/clubs.ts`, `apps/web/src/components/Club.tsx` and `Sticker.tsx`

A club is a page for a group. You open it with six letters. There are no names, no emails and no passwords. You pick a sticker, like a blue owl, and that's who you are.

**The database** has three kinds of rows: clubs, members and tickets. A member is a color and an animal and nothing else. When you join, your browser gets a secret key and keeps it. The database only stores a scrambled version of that key (a hash), so even somebody who reads the database can't pretend to be you.

**Tickets can't be made up easily.** A ticket's code carries the 24 measurements. The server doesn't believe the ticket's own answer. It does the math from [Prove](4-prove.md) again, and only takes tickets that come out as proved. It can't see your computer, though. Somebody who works at it could still invent 24 numbers. We say that on the page.

**The animal.** The club's animal is drawn with lights, and every proved fix lights one more of them. The members share one animal, so nobody is ranked. It's in `LightAnimal.tsx`.

**Bringing people in.** A club has six letters to type and a link to send. Both open the same page, and the new person still picks their own sticker.

**Staying tidy.** Each club has a limit on members and tickets. A club that nobody uses for a year deletes itself. The person who made a club can delete it at any time.

**No database, no problem.** If the owner hasn't set one up, the page says clubs aren't open yet, and everything else works.

## Check yourself

1. What do we know about a member of a club?
2. Why does the server do the math again?
3. What could still go wrong with somebody who wants to cheat?
