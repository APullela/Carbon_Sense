import type { Metadata } from 'next';
import Link from 'next/link';
import { Page } from '@/components/Band';
import { REPO } from '@/content/helper';
export const metadata: Metadata = { title: 'About' };
export default function About() {
  return (
    <Page
      word="About"
      color="var(--color-pink)"
      lead="People who write code can’t see what it uses. Nobody gets a bill for it, so nobody fixes it. We wanted to change that."
    >
      <section className="two">
        <div>
          <h2>Where it started</h2>
          <p>
            CarbonSense began as a team project at 804 Hacks in October 2026. That first version had the ferris wheel,
            the scanner that reads the shape of code, and the best time to run a job. This one is rebuilt from the
            ground up, and it measures fixes instead of guessing.
          </p>
        </div>
        <div>
          <h2>Who made it</h2>
          <p>
            The first version belongs to the whole 804 Hacks team. The owner is asking everyone how they’d like to be
            named here.
          </p>
          <p>
            The Virginia grid API was made by a teammate for 804 Hacks 2026.{' '}
            <a href="https://techbyarnav.github.io/804hacks-api/docs.html">Read its docs</a>. It’s shared under the MIT
            license.
          </p>
        </div>
      </section>
      <section className="two">
        <div>
          <h2>How AI was used</h2>
          <p>
            Claude Opus 5.6, in Claude Code, wrote most of this version’s code from a plan the owner gave it. Our log
            says what was asked, what it made, and how each piece was checked.
          </p>
          <p>
            <a href={`${REPO}/blob/main/AI_LOG.md`}>Read the AI log</a>
          </p>
        </div>
        <div>
          <h2>What we use</h2>
          <p>
            The big letters are Climate Crisis, a font drawn from Arctic sea ice data. Everything else is Atkinson
            Hyperlegible, made by the Braille Institute so letters are hard to mix up. Both are free under the SIL Open
            Font License.
          </p>
          <p>Three.js draws the ride. Tree-sitter reads the code. Next.js holds the site together.</p>
        </div>
      </section>
      <section>
        <h2>See for yourself</h2>
        <p>
          All of it is open. <a href={REPO}>Look at the code</a>, or read <Link href="/how-we-know">how we know</Link>{' '}
          our numbers.
        </p>
      </section>
    </Page>
  );
}
