/**
 * Each page has its own small thing at the top, standing on one of the ride's six-sided columns, drawn in the ride's colors. They are plain drawings, so these pages stay light.
 * Things that turn are turned by scrolling, like the coaster under them.
 */
import type { ReactNode } from 'react';
const INK = '#070B2B',
  CREAM = '#F2F8FF',
  RED = '#2D68FF',
  SUN = '#EEFF00',
  SKY = '#6AA8FF',
  CORAL = '#BFD300',
  PINK = '#EEFF00',
  LIME = '#B9DAFF',
  MINT = '#A9D2FF',
  WOOD = '#3673FF',
  STEEL = '#BADAFF';
const spin = (x: number, y: number) => ({ transformOrigin: `${x}px ${y}px` });
export const Tree = ({ x, y, k = 1, c = '#4585FF' }: { x: number; y: number; k?: number; c?: string }) => (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <path d="M0 0v-26" strokeWidth="7" stroke={WOOD} />
    <path d="M-21 -20L0 -52L21 -20ZM-16 -40L0 -72L16 -40Z" fill={c} />
  </g>
);
export const Turbine = ({ x, y, h, r }: { x: number; y: number; h: number; r: number }) => (
  <>
    <path d={`M${x - 7} ${y}L${x - 3} ${y - h}h6L${x + 7} ${y}Z`} fill="#fff" />
    <g className="turn" style={spin(x, y - h)}>
      {[0, 120, 240].map((a) => (
        <path
          key={a}
          transform={`translate(${x} ${y - h}) rotate(${a})`}
          d={`M0 0C${r * 0.13} ${-r * 0.2} ${r * 0.1} ${-r * 0.7} 0 ${-r}C${-r * 0.06} ${-r * 0.6} ${-r * 0.06} ${-r * 0.3} 0 0Z`}
          fill="#fff"
        />
      ))}
    </g>
    <circle cx={x} cy={y - h} r="6" fill={SUN} />
  </>
);
const Tent = ({ x, y, w, h, c }: { x: number; y: number; w: number; h: number; c: string }) => {
  const top = y - h,
    eave = y - h * 0.45,
    n = 5,
    at = (k: number, half: number) => x - half + (k / n) * half * 2;
  return (
    <g>
      <path d={`M${x} ${top}V${top - 34}`} />
      <path d={`M${x} ${top - 34}l26 8-26 9Z`} fill={SUN} />
      <path d={`M${x - w * 0.42} ${eave}L${x - w / 2} ${y}H${x + w / 2}L${x + w * 0.42} ${eave}Z`} fill={CREAM} />
      {[1, 3].map((k) => (
        <path
          key={k}
          d={`M${at(k, w * 0.42)} ${eave}L${at(k, w / 2)} ${y}H${at(k + 1, w / 2)}L${at(k + 1, w * 0.42)} ${eave}Z`}
          fill={c}
          stroke="none"
        />
      ))}
      <path d={`M${x - w * 0.11} ${y}V${eave + 22}Q${x} ${eave + 4} ${x + w * 0.11} ${eave + 22}V${y}Z`} fill={INK} />
      <path
        d={`M${x} ${top}Q${x - w * 0.2} ${eave - 20} ${x - w * 0.5} ${eave}H${x + w * 0.5}Q${x + w * 0.2} ${eave - 20} ${x} ${top}Z`}
        fill={c}
      />
      <path
        d={`M${x} ${top}Q${x - w * 0.07} ${eave - 24} ${x - w * 0.17} ${eave}H${x + w * 0.17}Q${x + w * 0.07} ${eave - 24} ${x} ${top}Z`}
        fill={CREAM}
        stroke="none"
      />
      <path d={`M${x - w / 2} ${eave}${`q${w / 20} 13 ${w / 10} 0`.repeat(10)}`} fill={c} />
    </g>
  );
};
const Balloon = ({ x, y, to, c }: { x: number; y: number; to: [number, number]; c: string }) => (
  <>
    <path d={`M${x} ${y + 20}Q${x} ${(y + to[1]) / 2} ${to[0]} ${to[1]}`} strokeWidth="2.5" />
    <path
      d={`M${x} ${y + 22}C${x - 24} ${y + 4} ${x - 18} ${y - 22} ${x} ${y - 22}S${x + 24} ${y + 4} ${x} ${y + 22}Z`}
      fill={c}
    />
    <path d={`M${x - 8} ${y - 6}q2 -8 8 -9`} stroke="#fff" strokeWidth="3" />
  </>
);
const cabins = [SUN, PINK, MINT, SKY, CORAL, LIME, SUN, PINK];
/** A computer that has checked its files. */
const Checked = ({ x, y, c }: { x: number; y: number; c: string }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M-16 96H16L22 128H-22Z" fill={WOOD} />
    <path d="M-42 128H42" strokeWidth="13" />
    <rect x="-82" y="-26" width="164" height="124" rx="10" fill={INK} />
    <rect x="-70" y="-14" width="140" height="100" rx="3" fill={c} />
    <path d="M-34 38L-10 62L38 10" strokeWidth="19" />
  </g>
);
const SCENES: Record<string, ReactNode> = {
  // The same check twice. The second one is lit, and the gate holds it back.
  Repeats: (
    <>
      <Tree x={16} y={314} k={0.8} />
      <Checked x={112} y={176} c={CREAM} />
      <Checked x={362} y={176} c={SUN} />
      <rect x="216" y="214" width="34" height="108" rx="4" fill={INK} />
      <g className="scene-arm" style={spin(233, 236)}>
        <path d="M186 236H474" strokeWidth="30" />
        <path d="M190 236H470" stroke="#fff" strokeWidth="20" />
        <path d="M262 236h26M322 236h26M382 236h26M442 236h26" stroke={SKY} strokeWidth="20" strokeLinecap="butt" />
        <path d="M178 218h26v36h-26Z" fill={INK} />
      </g>
      <circle cx="233" cy="236" r="12" fill={SUN} />
    </>
  ),
  // A board of code under a magnifying glass. One line is hot.
  Scan: (
    <>
      <path d="M118 304V210M306 304V210" stroke={WOOD} strokeWidth="13" />
      <rect x="76" y="36" width="272" height="196" rx="8" fill={CREAM} />
      <path d="M76 66V44q0-8 8-8h256q8 0 8 8v22Z" fill={INK} />
      {[RED, SUN, MINT].map((c, i) => (
        <circle key={c} cx={96 + i * 18} cy="51" r="5" fill={c} stroke="none" />
      ))}
      <g stroke="none">
        {[
          [98, 84, 92, INK],
          [118, 106, 64, '#4B8BFF'],
          [190, 106, 74, INK],
          [118, 128, 126, INK],
          [138, 150, 176, CORAL],
          [138, 172, 88, INK],
          [118, 194, 46, '#4B8BFF'],
        ].map(([x, y, w, c]) => (
          <rect
            key={`${x} ${y}`}
            x={x}
            y={y}
            width={w}
            height="11"
            rx="5.5"
            fill={c as string}
            opacity={c === INK ? 0.72 : 1}
          />
        ))}
      </g>
      <path d="M350 214L408 280" strokeWidth="30" />
      <path d="M352 216L408 280" stroke={RED} strokeWidth="20" />
      <circle cx="306" cy="164" r="68" fill="#fff" />
      <g stroke="none">
        <path d="M245 150H367A63 63 0 0 1 367 180H245A63 63 0 0 1 245 150Z" fill={CORAL} />
        <path d="M290 121H338" stroke={INK} strokeWidth="15" opacity=".72" />
        <path d="M264 208H326" stroke={INK} strokeWidth="15" opacity=".72" />
      </g>
      <circle cx="306" cy="164" r="68" strokeWidth="13" />
      <circle cx="306" cy="164" r="68" stroke={SUN} strokeWidth="5" />
      <path d="M266 134q12 -20 32 -24" stroke="#fff" strokeWidth="6" />
      <Tree x={44} y={306} k={0.9} />
      <Tree x={440} y={308} k={0.8} />
    </>
  ),
  // Wind turbines, and a sun that is a clock.
  'Clean hours': (
    <>
      <g className="turn slow" style={spin(248, 104)}>
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} transform={`rotate(${i * 30} 248 104)`} d="M238 24L248 2L258 24Z" fill={SUN} />
        ))}
      </g>
      <circle cx="248" cy="104" r="68" fill={SUN} />
      <circle cx="248" cy="104" r="53" fill={CREAM} />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} transform={`rotate(${i * 30} 248 104)`} d={`M248 57v${i % 3 ? 5 : 10}`} />
      ))}
      <path d="M248 104L222 88" strokeWidth="7" />
      <path className="turn" style={spin(248, 104)} d="M248 104V66" strokeWidth="5" stroke={RED} />
      <circle cx="248" cy="104" r="5" fill={INK} />
      <Turbine x={92} y={304} h={186} r={84} />
      <Turbine x={398} y={304} h={164} r={74} />
      <path d="M182 304l14-44h104l14 44Z" fill="#3572FF" />
      <path d="M190 282h116M226 260l-8 44M270 260l8 44" stroke="#C1DEFF" strokeWidth="3" />
      <Tree x={146} y={306} k={0.8} />
      <Tree x={344} y={306} k={0.9} />
    </>
  ),
  // A house with its lights on and the washing outside.
  'At home': (
    <>
      <path d="M262 92V50h30v68" fill={CORAL} />
      <rect x="118" y="140" width="196" height="164" fill={CREAM} />
      <path d="M94 146L216 50L338 146Z" fill={RED} />
      <circle cx="216" cy="108" r="15" fill={SUN} />
      <rect x="196" y="222" width="46" height="82" rx="4" fill="#3572FF" />
      <circle cx="232" cy="266" r="3.5" fill={SUN} />
      {[138, 256].map((x) => (
        <g key={x}>
          <rect x={x} y="172" width="42" height="42" fill={SUN} />
          <path d={`M${x + 21} 172v42M${x} 193h42`} strokeWidth="3" />
        </g>
      ))}
      <path d="M340 304V178M452 304V178" stroke={WOOD} strokeWidth="8" />
      <path d="M340 188Q396 206 452 188" strokeWidth="3" />
      <path d="M352 192l12-2 6 6 9 1 7-4 9 6-6 13-5-2v33h-27v-34l-6 2Z" fill={PINK} />
      <path d="M408 199l26-4 3 46-10 1-5-26-3 27-11 1Z" fill={SKY} />
      <Tree x={62} y={306} k={1.3} />
      <Tree x={28} y={308} k={0.8} c={LIME} />
    </>
  ),
  // A lighthouse. Its lamp is on.
  Learn: (
    <>
      <defs>
        <radialGradient id="beam" gradientUnits="userSpaceOnUse" cx="240" cy="78" r="250">
          <stop offset=".08" stopColor="#DBEBFF" stopOpacity=".75" />
          <stop offset="1" stopColor="#DBEBFF" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M232 76L-20 44V158ZM248 76L500 40V152Z" fill="url(#beam)" stroke="none" />
      <path d="M196 296L214 108h52l18 188Z" fill={CREAM} />
      <path d="M210.800 142h58.400l3.300 34h-65ZM204 212h72l3.400 34h-78.800Z" fill={RED} />
      <path d="M228 296v-26q12-14 24 0v26Z" fill={INK} />
      <path d="M200 108h80" strokeWidth="9" />
      <rect x="218" y="60" width="44" height="46" fill={SUN} />
      <path d="M240 60v46" strokeWidth="3" />
      <path d="M210 62Q240 20 270 62Z" fill={RED} />
      <path d="M240 40V22" />
      <path d="M284 304v-54h96v54Z" fill={CREAM} />
      <path d="M272 254l22-36h76l22 36Z" fill="#3572FF" />
      <rect x="304" y="268" width="22" height="20" fill={SUN} />
      <path d="M346 304v-34h20v34" fill={WOOD} />
      <path d="M96 308q6-34 36-34 14-20 36-4 30 0 32 38Z" fill="#7BB3FF" />
      <Tree x={424} y={308} k={1} />
      <Tree x={74} y={310} k={0.8} />
    </>
  ),
  // The electric meter from the front page, with the wires it hangs on.
  'How we know': (
    <>
      <path d="M240 44Q330 96 404 56M404 56Q470 104 620 62" strokeWidth="3" />
      {[404].map((x) => (
        <g key={x}>
          <path d={`M${x} 304V38`} stroke={WOOD} strokeWidth="10" />
          <path d={`M${x - 26} 60h52`} stroke={WOOD} strokeWidth="8" />
          <path d={`M${x - 22} 54v-8M${x + 22} 54v-8`} stroke={MINT} strokeWidth="7" />
        </g>
      ))}
      <rect x="231" y="32" width="18" height="30" fill={STEEL} />
      <rect x="170" y="206" width="140" height="92" rx="9" fill={RED} />
      <rect x="150" y="290" width="180" height="17" rx="5" fill={INK} />
      <circle cx="240" cy="136" r="88" fill={SUN} />
      <circle cx="240" cy="136" r="73" fill={CREAM} />
      {[-48, -16, 16, 48].map((x, i) => (
        <g key={x}>
          <circle cx={240 + x} cy="106" r="13.500" strokeWidth="2.500" />
          <path d={`M${240 + x} 106l${[6, -3, 8, -7][i]} ${[-6, -8, 2, 5][i]}`} stroke={RED} strokeWidth="3" />
        </g>
      ))}
      <rect x="182" y="148" width="116" height="20" rx="5" fill={INK} />
      <path d="M190 158h100" stroke={STEEL} strokeWidth="6" />
      <path d="M212 158h14" stroke={RED} strokeWidth="6" />
      <rect x="190" y="222" width="100" height="30" fill={INK} stroke={SUN} strokeWidth="5" />
      <g stroke="none" fill="#fff">
        {[0, 1, 2, 3, 4].map((i) => (
          <rect key={i} x={197 + i * 18} y="228" width="14" height="18" rx="2" fill={i === 4 ? CORAL : CREAM} />
        ))}
      </g>
      <path d="M200 272h80" stroke={CREAM} strokeWidth="6" />
      <path d="M318 252L356 206" stroke={INK} strokeWidth="13" />
      <path d="M318 252L354 208" stroke={STEEL} strokeWidth="6" />
      <circle cx="357" cy="204" r="12" fill={SUN} />
      <Tree x={36} y={308} k={0.9} />
      <Tree x={452} y={308} k={1} />
    </>
  ),
  // Fairground tents and balloons.
  Clubs: (
    <>
      <Tent x={368} y={304} w={150} h={150} c={SKY} />
      <Tent x={184} y={304} w={240} h={216} c={RED} />
      <Balloon x={428} y={60} to={[446, 270]} c={PINK} />
      <Balloon x={462} y={86} to={[446, 270]} c={SUN} />
      <Balloon x={478} y={44} to={[446, 270]} c={MINT} />
      <path d="M442 304v-34h8v34Z" fill={WOOD} />
      <Tree x={36} y={308} k={1} />
    </>
  ),
  // The stand that gave the sample project its name.
  Demo: (
    <>
      <path d="M104 304V110M376 304V110" stroke={WOOD} strokeWidth="12" />
      <rect x="86" y="212" width="308" height="92" fill={SUN} />
      <path d="M86 236h308" />
      <rect x="72" y="198" width="336" height="20" rx="5" fill={WOOD} />
      <text x="240" y="282" textAnchor="middle" fontSize="34" fontFamily="var(--font-word)" fill={INK} stroke="none">
        Lemonade
      </text>
      <path d="M96 60H384L418 124H62Z" fill={CREAM} />
      {[0, 2, 4].map((i) => (
        <path
          key={i}
          d={`M${96 + (i * 288) / 6} 60h48L${62 + ((i + 1) * 356) / 6} 124h${-356 / 6}Z`}
          fill={RED}
          stroke="none"
        />
      ))}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path key={i} d={`M${62 + (i * 356) / 6} 124a${356 / 12} 20 0 0 0 ${356 / 6} 0Z`} fill={i % 2 ? CREAM : RED} />
      ))}
      <path d="M96 60H384L418 124H62Z" />
      <path d="M150 196l-7-42h46l-7 42Z" fill="#fff" />
      <path d="M149 190l-4-22h42l-4 22Z" fill={SUN} stroke="none" />
      <path d="M150 196l-7-42h46l-7 42ZM189 162q18 4 0 24" />
      {[222, 252].map((x) => (
        <path key={x} d={`M${x} 196l-4-26h22l-4 26Z`} fill={SUN} />
      ))}
      {[
        [306, 186],
        [330, 186],
        [354, 186],
        [318, 170],
        [342, 170],
      ].map(([x, y]) => (
        <path key={`${x} ${y}`} d={`M${x! - 13} ${y}q4-10 13-10t13 10q-4 10-13 10t-13-10Z`} fill="#F6FFB6" />
      ))}
      <Tree x={34} y={308} k={1.1} />
      <Tree x={450} y={308} k={0.9} />
    </>
  ),
  // The ferris wheel the first version had.
  About: (
    <>
      <path d="M240 150L168 304M240 150L312 304" stroke={CREAM} strokeWidth="13" />
      <path d="M140 304h200" stroke={WOOD} strokeWidth="15" />
      <circle cx="240" cy="150" r="112" stroke={INK} strokeWidth="14" />
      <circle cx="240" cy="150" r="112" stroke={CREAM} strokeWidth="7" />
      <circle cx="240" cy="150" r="66" stroke={CREAM} strokeWidth="5" />
      <g className="turn slow" style={spin(240, 150)}>
        {cabins.map((c, i) => {
          const a = (i / 8) * Math.PI * 2,
            x = 240 + Math.sin(a) * 112,
            y = 150 - Math.cos(a) * 112;
          return (
            <g key={i}>
              <path d={`M240 150L${x.toFixed(1)} ${y.toFixed(1)}`} stroke={CREAM} strokeWidth="5" />
              <g className="unturn slow" style={spin(+x.toFixed(1), +y.toFixed(1))}>
                <path
                  transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
                  d="M-21 -2Q0 -20 21 -2V20q0 6-6 6h-30q-6 0-6-6Z"
                  fill={c}
                />
              </g>
            </g>
          );
        })}
      </g>
      <circle cx="240" cy="150" r="20" fill={SUN} />
      <Tent x={398} y={304} w={110} h={104} c={MINT} />
      <Tree x={76} y={308} k={1.1} />
      <Tree x={40} y={308} k={0.8} c={LIME} />
    </>
  ),
  // Your computer, locked.
  Privacy: (
    <>
      <rect x="96" y="58" width="288" height="190" rx="13" fill={INK} />
      <rect x="112" y="74" width="256" height="158" rx="4" fill={SKY} />
      <g stroke="none" fill="#fff" opacity=".7">
        {[
          [128, 90, 60],
          [142, 110, 42],
          [142, 130, 30],
          [128, 210, 50],
          [308, 90, 44],
          [316, 210, 36],
        ].map(([x, y, w]) => (
          <rect key={`${x} ${y}`} x={x} y={y} width={w} height="9" rx="4.500" />
        ))}
      </g>
      <path d="M62 270l28-24h300l28 24v14q0 14-14 14H76q-14 0-14-14Z" fill={STEEL} />
      <path d="M62 272h356M204 272q4 12 14 12h44q10 0 14-12" />
      <path d="M208 142v-24a32 32 0 0 1 64 0v24" strokeWidth="21" />
      <path d="M208 142v-24a32 32 0 0 1 64 0v24" stroke={STEEL} strokeWidth="11" />
      <rect x="188" y="138" width="104" height="82" rx="11" fill={SUN} />
      <circle cx="240" cy="172" r="10" fill={INK} />
      <path d="M240 176v20" strokeWidth="9" />
      <Tree x={36} y={306} k={0.9} />
      <Tree x={446} y={306} k={1} />
    </>
  ),
};
/** Rows of carbon columns, like the land beside the ride, in a shade of the page's own color. */
const R = 26,
  hex = (x: number, y: number) => `M${x - R} ${y}l${R / 2} -9h${R}l${R / 2} 9l${-R / 2} 9h${-R}Z`,
  row = (n: number, base: number, tall: number, off: number) =>
    Array.from({ length: n }, (_, i) => {
      const x = off + i * R * 1.52,
        far = Math.abs(x - 760) / 900;
      return [
        Math.round(x),
        Math.round(
          base -
            (0.35 + 0.65 * far) * tall * (0.55 + 0.3 * Math.sin(i * 0.63 + off) + 0.22 * Math.sin(i * 1.9 + off * 2)),
        ),
      ] as const;
    }),
  ROWS = [
    { cols: row(44, 262, 190, -10), side: '#0B32E0', top: '#1953FF' },
    { cols: row(44, 292, 120, 12), side: '#0B28C1', top: '#0F45FF' },
  ];
const Far = () => (
  <svg className="scene-far" viewBox="0 0 1600 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    {ROWS.map((r) => (
      <g key={r.side}>
        {r.cols.map(([x, y]) => (
          <g key={x}>
            <path d={`M${x - R} ${y}V300H${x + R}V${y}l${-R / 2} 9h${-R}Z`} fill={r.side} />
            <path d={hex(x, y)} fill={r.top} />
          </g>
        ))}
      </g>
    ))}
  </svg>
);
export function Scene({ of }: { of: string }) {
  return (
    <div className="scene">
      <Far />
      <svg
        className="scene-isle"
        viewBox="0 0 480 372"
        aria-hidden="true"
        fill="none"
        stroke={INK}
        strokeWidth="4"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path d="M-22 322V384H502V322L414 350H66Z" fill="#306CFF" />
        <path d="M66 350V384M414 350V384" />
        <path d="M-22 322L66 294H414L502 322L414 350H66Z" fill="#A6D0FF" />
        {SCENES[of === 'Owner' ? 'Privacy' : of]}
      </svg>
    </div>
  );
}
