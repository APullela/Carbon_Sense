import type { Metadata } from 'next';
import { LightWord } from '@/components/Pile';
import { ProjectBox } from '@/components/ProjectBox';
export const metadata: Metadata = { title: 'Page not found' };
export default function NotFound() {
  return (
    <main id="main" className="sky lost" data-lights="" data-sky="dark">
      <LightWord text="404" />
      <h1>This page isn’t here. The repeats are.</h1>
      <ProjectBox />
    </main>
  );
}
