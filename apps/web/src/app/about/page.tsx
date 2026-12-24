import type { Metadata } from 'next';
import Link from 'next/link';
import { Page } from '@/components/Band';
import { WhoDoes } from '@/components/WhoDoes';
import { REPO } from '@/content/helper';
export const metadata: Metadata = {
  title: 'About',
  description: 'Who made CarbonSense, where the idea came from, and which parts use AI.',
};
export default function About() {
  return (
    <Page
      word="About"
      lead="Computers do the same work twice, and nobody sees it. We wanted people to see it, and to stop it."
    >
      <section className="two">
        <div>
          <h2>What it’s for</h2>
          <p>
            CarbonSense is made for Technovation 2027. It finds checks that run again on files that already passed, and
            puts a gate in front of them. For the work that’s left, it finds waste in code, measures whether a fix
            helped, and says when Virginia’s power is cleaner.
          </p>
          <p>
            Our own project uses the gate too. <a href={`${REPO}/actions`}>See its runs on GitHub</a>
          </p>
        </div>
        <div>
          <h2>Where the idea came from</h2>
          <p>
            The idea comes from the 804 Hacks CarbonSense team, in October 2026. Their version had a ferris wheel, a
            scanner that reads the shape of code, and the best time to run a job. With their yes, we kept the idea and
            built this site from the ground up. The repeats, the gate and the measured fixes are new.
          </p>
          <p>
            The Virginia grid API is theirs too.{' '}
            <a href="https://techbyarnav.github.io/804hacks-api/docs.html">Read its docs</a>. It’s shared under the MIT
            license.
          </p>
        </div>
      </section>
      <section className="two night">
        <div>
          <h2>AI inside CarbonSense</h2>
          <p>
            One step of four needs AI. Everybody writes checks in their own way, so plain rules can’t read them well.
            The model is gpt-oss-120b, running at Groq. <Link href="/how-we-know#ai">How we test it</Link>
          </p>
          <WhoDoes />
        </div>
        <div>
          <h2>AI that helped build it</h2>
          <p>
            Claude Opus 5.6, in Claude Code, wrote most of this version’s code from a plan the owner gave it. Our log
            says what was asked, what it made, and how each piece was checked.
          </p>
          <p>
            <a href={`${REPO}/blob/main/AI_LOG.md`}>Read the AI log</a>
          </p>
        </div>
      </section>
      <section className="two night burn">
        <div>
          <h2>See for yourself</h2>
          <p>
            All of it is open, under the <a href={`${REPO}/blob/main/LICENSE`}>MIT license</a>.{' '}
            <a href={REPO}>Look at the code</a>, or read <Link href="/how-we-know">how we know</Link> our numbers.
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
    </Page>
  );
}
