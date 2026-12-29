import type { Metadata } from 'next';
import Link from 'next/link';
import { Page, Sky } from '@/components/Band';
import { Fan } from '@/components/Fan';
import { Glass } from '@/components/Glass';
import { Pile, Piles } from '@/components/Pile';
import { WhoDoes } from '@/components/WhoDoes';
import { OWN } from '@/content/gate';
import { REPO } from '@/content/helper';
export const metadata: Metadata = {
  title: 'About',
  description: 'Who made CarbonSense, where the idea came from, and which parts use AI.',
};
export default function About() {
  return (
    <Page
      sky={
        <Sky name="about">
          <Piles id="about">
            <div>
              <h1>Computers do the same work twice, and nobody sees it.</h1>
              <p className="big">
                CarbonSense is for people who write code and share it on GitHub. It shows the repeats, and stops them.
              </p>
            </div>
            <figure>
              <div>
                <Pile n={OWN.full} hot={OWN.full - OWN.skipped} />
              </div>
              <div>
                <Pile n={OWN.skipped} mint={OWN.skipped} />
              </div>
              <figcaption>
                <span>
                  <b>{OWN.full} seconds</b> our own check
                </span>
                <span>
                  <b>{OWN.skipped} seconds</b> with the gate
                </span>
              </figcaption>
            </figure>
          </Piles>
        </Sky>
      }
    >
      <div className="about">
        <section>
          <h2>Where the idea came from</h2>
          <p>
            The 804 Hacks CarbonSense team had it in October 2026. Their version had a ferris wheel, a scanner that
            reads the shape of code, and the best time to run a job. With their yes, we kept the idea and built this
            site from the ground up. The repeats, the gate and the measured fixes are new.
          </p>
          <p>
            The Virginia grid API is theirs too.{' '}
            <a href="https://techbyarnav.github.io/804hacks-api/docs.html">Read its docs</a>
          </p>
        </section>
        <section>
          <h2>What AI does here</h2>
          <p>
            One step of four. Everybody writes checks in their own way, so plain rules can’t read them well. The model
            is gpt-oss-120b, running at Groq. <Link href="/how-we-know#ai">How we test it</Link>
          </p>
          <WhoDoes />
          <p>
            Claude Opus 5.6, in Claude Code, wrote most of this version’s code.{' '}
            <a href={`${REPO}/blob/main/AI_LOG.md`}>Read the AI log</a>
          </p>
        </section>
        <section>
          <h2>Look inside</h2>
          <p>
            All our own code is open, under the <a href={`${REPO}/blob/main/LICENSE`}>MIT license</a>.{' '}
            <a href={REPO}>Look at the code</a>, or at <a href={`${REPO}/actions`}>our own runs with the gate</a>.
          </p>
          <p>
            The letters are Geist and Geist Mono, by Vercel, and Special Gothic Expanded One for the titles. Every
            picture made of lights is drawn by our own code. The main buttons, the map lines and the rings behind the
            pages, the club pin, the flying stickers, the glass name, the fan of cards, the ribbed glass, the water and
            the small hills come from <a href="https://reactdrops.dev">ReactDrops</a>. Made for Technovation 2027.
          </p>
        </section>
      </div>
      <Glass />
      <Fan />
    </Page>
  );
}
