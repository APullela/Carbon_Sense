import type { Metadata } from 'next';
import Link from 'next/link';
import { Page } from '@/components/Band';
import { REPO } from '@/content/helper';
export const metadata: Metadata = { title: 'About' };
export default function About() {
  return (
    <Page
      word="About"
      lead="People who write code can’t see what it uses. No bill says which line of code did it. We wanted to change that."
    >
      <section className="two">
        <div>
          <h2>What it’s for</h2>
          <p>
            CarbonSense is made for Technovation 2027. It finds waste in code, measures whether a fix helped, and says
            when Virginia’s power is cleanest.
          </p>
        </div>
        <div>
          <h2>Where the idea came from</h2>
          <p>
            A team thought of it first, at 804 Hacks in October 2026. That version had a ferris wheel, a scanner that
            reads the shape of code, and the best time to run a job. We kept the idea and built this site from the
            ground up. It measures fixes instead of guessing.
          </p>
          <p>
            A teammate made the Virginia grid API there.{' '}
            <a href="https://techbyarnav.github.io/804hacks-api/docs.html">Read its docs</a>. It’s shared under the MIT
            license.
          </p>
        </div>
      </section>
      <section className="two night">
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
            The big letters are Archivo, by Omnibus-Type. Everything else is Atkinson Hyperlegible, made by the Braille
            Institute so letters are hard to mix up. Both are free under the SIL Open Font License.
          </p>
          <p>Three.js draws the ride. Tree-sitter reads the code. Next.js holds the site together.</p>
        </div>
      </section>
      <section className="night burn">
        <h2>See for yourself</h2>
        <p>
          All of it is open. <a href={REPO}>Look at the code</a>, or read <Link href="/how-we-know">how we know</Link>{' '}
          our numbers.
        </p>
      </section>
    </Page>
  );
}
