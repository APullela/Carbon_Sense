import type { Metadata } from 'next';
import { LightWord } from '@/components/Pile';
import { ProjectBox } from '@/components/ProjectBox';
import { Shapes } from '@/components/Shapes';
import { Said } from '@/components/Said';
import { Veil } from '@/components/Veil';
export const metadata: Metadata = { title: 'Page not found' };
export default function NotFound() {
  return (
    <main id="main" className="sky lost" data-lights="" data-sky="dark">
      <LightWord text="404" />
      <h1>
        <Said>This page isn’t here. The repeats are.</Said>
      </h1>
      <ProjectBox />
      <Shapes />
      <Veil />
    </main>
  );
}
