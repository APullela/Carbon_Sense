/** One picture for each lesson, drawn like the islands at the top of the pages. */
import type { ReactNode } from 'react';
import { Tree, Turbine } from './Scene';
const INK = '#0E1B36',
  CREAM = '#FFF3DC',
  RED = '#C8402A',
  SUN = '#FFC24A',
  SKY = '#5FB0E5',
  CORAL = '#F0674A',
  MINT = '#58C79A',
  WOOD = '#8A5B3A',
  STEEL = '#C6D0D8',
  GRASS = '#4FA06C';
const Ground = ({ c = GRASS }: { c?: string }) => <path d="M-40 262Q120 246 260 254T540 250V340H-40Z" fill={c} />;
const Puff = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <path
    transform={`translate(${x} ${y}) scale(${r / 40})`}
    d="M-52 22a24 24 0 0 1 2-46a34 34 0 0 1 60-16a30 30 0 0 1 44 28a20 20 0 0 1 -6 34Z"
    fill="#fff"
    vectorEffect="non-scaling-stroke"
  />
);
/** One carbon and two oxygens. */
const Molecule = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`} strokeWidth="3">
    <path d="M-24 -3H24M-24 3H24" />
    <circle cx="-24" r="11" fill={CORAL} />
    <circle cx="24" r="11" fill={CORAL} />
    <circle r="13" fill={INK} />
    <g fontSize="13" fontWeight="800" textAnchor="middle" stroke="none" fontFamily="var(--font-body)">
      <text x="-24" y="4.500" fill={INK}>
        O
      </text>
      <text x="24" y="4.500" fill={INK}>
        O
      </text>
      <text y="4.500" fill="#fff">
        C
      </text>
    </g>
  </g>
);
const Pylon = ({ x, y, k = 1 }: { x: number; y: number; k?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <path d="M-26 0L-8 -118L0 -164L8 -118L26 0M-20 -40L15 -72M20 -40L-15 -72M-13 -86L9 -112M13 -86L-9 -112" />
    <path d="M-44 -118H44M-32 -144H32" strokeWidth="6" />
    <path d="M-42 -114v12M42 -114v12M-30 -140v11M30 -140v11" stroke={CREAM} strokeWidth="6" />
  </g>
);
const Laptop = ({ x, y, children, screen = SKY }: { x: number; y: number; children?: ReactNode; screen?: string }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x="-92" y="-138" width="184" height="124" rx="9" fill={INK} />
    <rect x="-81" y="-127" width="162" height="101" rx="3" fill={screen} />
    {children}
    <path d="M-114 -2l18-14H96l18 14v5q0 9-9 9H-105q-9 0-9-9Z" fill={STEEL} />
  </g>
);
const PICTURES: ReactNode[] = [
  // Two chimneys, and what comes out of them.
  <>
    <Ground />
    <Puff x={146} y={64} r={35} />
    <Puff x={250} y={40} r={44} />
    <Puff x={376} y={62} r={56} />
    <Molecule x={252} y={34} />
    <Molecule x={378} y={56} />
    {[92, 156].map((x) => (
      <g key={x}>
        <path d={`M${x - 15} 262L${x - 11} 104h22L${x + 15} 262Z`} fill={CREAM} />
        <path d={`M${x - 11.5} 118h23l0.700 24h-24.400Z`} fill={RED} />
        <path d={`M${x - 13} 166h26l0.700 24h-27.400Z`} fill={RED} />
      </g>
    ))}
    <path d="M190 262v-86l46-28v28l46-28v28l46-28v114Z" fill={CORAL} />
    {[206, 246, 286].map((x) => (
      <rect key={x} x={x} y="196" width="24" height="24" fill={SUN} />
    ))}
    <path d="M296 262v-28h20v28" fill={INK} />
    <Tree x={392} y={262} k={1.1} />
    <Tree x={438} y={260} k={0.8} />
  </>,
  // From a power plant, over the wires, to a window with a light in it.
  <>
    <Ground />
    <path
      d="M-20 108Q80 166 164 160M244 160Q320 184 392 184M-20 80Q80 140 175 134M233 134Q320 164 404 164"
      strokeWidth="3"
    />
    <Puff x={74} y={78} r={30} />
    <path d="M22 262Q44 190 36 116H104Q96 190 118 262Z" fill={CREAM} />
    <path d="M36 116q34 13 68 0" />
    <Pylon x={204} y={258} k={0.96} />
    <Turbine x={304} y={256} h={148} r={54} />
    <path d="M362 260v-76h100v76Z" fill={CREAM} />
    <path d="M346 190L412 138L478 190Z" fill={RED} />
    <rect x="380" y="206" width="28" height="28" fill={SUN} />
    <path d="M394 206v28M380 220h28" strokeWidth="3" />
    <path d="M426 260v-44h22v44" fill="#2F6CB3" />
  </>,
  // A house by the sea. The dotted line is where the water used to be.
  <>
    <path d="M176 270V130H360V270Z" fill={CREAM} />
    <path d="M152 138L268 46L384 138Z" fill="#2F6CB3" />
    <path d="M320 88V50h26v58" fill={CORAL} />
    <rect x="196" y="156" width="38" height="38" fill={SUN} />
    <path d="M215 156v38M196 175h38" strokeWidth="3" />
    <rect x="300" y="156" width="38" height="38" fill={SUN} />
    <path d="M319 156v38M300 175h38" strokeWidth="3" />
    <path d="M248 270V164h38V270" fill={RED} />
    <path d="M428 300V96" stroke={INK} strokeWidth="21" />
    <path d="M428 300V96" stroke={CREAM} strokeWidth="13" />
    {[116, 140, 164, 188].map((y, i) => (
      <path key={y} d={`M422 ${y}h${i % 2 ? 7 : 12}`} strokeWidth="3" />
    ))}
    <path d="M-20 216q20 -14 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0V340H-20Z" fill={SKY} />
    <path d="M-20 264H500" stroke="#fff" strokeDasharray="4 13" strokeWidth="5" />
    <path d="M52 232h34M116 246h22M326 240h30M392 254h28M222 240h26" stroke="#fff" />
    <path d="M44 210l12 -32h72l14 32q-49 16 -98 0Z" fill={WOOD} />
    <path d="M92 178V92l50 72H92M84 100L46 164H84Z" fill={CREAM} />
  </>,
  // A loop that never stops, and the machine room it keeps awake.
  <>
    <Ground c="#B5341F" />
    <path d="M232 262Q286 284 316 250" strokeWidth="13" />
    <path d="M232 262Q286 284 316 250" stroke={SUN} strokeWidth="5" />
    <Laptop x={136} y={258} screen={CREAM}>
      <g transform="translate(0 -77)">
        <path d="M32 -12A34 34 0 1 0 34 6" strokeWidth="11" />
        <path d="M42 -34l-4 30-26-12Z" fill={INK} />
        <circle r="8" fill={RED} />
      </g>
    </Laptop>
    {[316, 392].map((x, k) => (
      <g key={x}>
        <rect x={x} y="60" width="68" height="196" rx="6" fill="#23304F" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <g key={i}>
            <rect x={x + 9} y={72 + i * 29} width="50" height="21" rx="3" fill={STEEL} strokeWidth="3" />
            <circle cx={x + 19} cy={82.5 + i * 29} r="4" fill={(i + k) % 3 ? MINT : SUN} stroke="none" />
            <path d={`M${x + 31} ${82.5 + i * 29}h20`} strokeWidth="3" />
          </g>
        ))}
      </g>
    ))}
    <path d="M334 44q-9 -12 0 -22t0 -20M426 44q-9 -12 0 -22t0 -20" stroke={CREAM} strokeWidth="6" />
  </>,
  // The same computer, asleep until there is wind.
  <>
    <Ground />
    <path d="M124 28a42 42 0 1 0 38 62a34 34 0 0 1 -38 -62Z" fill={CREAM} />
    <Turbine x={350} y={252} h={176} r={82} />
    <Turbine x={436} y={254} h={118} r={52} />
    <Laptop x={176} y={262} screen="#23304F">
      <path d="M-34 -78q13 13 26 0M10 -78q13 13 26 0" stroke={CREAM} strokeWidth="6" />
      <path d="M-8 -54q9 7 18 0" stroke={CREAM} strokeWidth="5" />
    </Laptop>
    <g strokeWidth="6">
      <path d="M232 96h20l-20 22h20" />
      <path d="M262 62h15l-15 17h15" strokeWidth="5" />
    </g>
    <Tree x={34} y={262} k={1.1} />
  </>,
];
export function LessonPicture({ n }: { n: number }) {
  return (
    <svg
      viewBox="0 0 480 300"
      aria-hidden="true"
      fill="none"
      stroke={INK}
      strokeWidth="4"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {PICTURES[n]}
    </svg>
  );
}
