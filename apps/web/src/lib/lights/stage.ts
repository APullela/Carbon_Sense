import { cell } from '../env';
import type { Pose } from './floor';
import type { Paved } from './road';
import type { Shape, View } from './shapes';
export type Scene = {
  shape: (v: View) => Shape;
  /** How far the camera flies through the lights on the way in. */
  fly?: number;
  /** This picture turns with `stage.spin`. */
  turns?: boolean;
  /** The gate is part of this picture. */
  gate?: boolean;
  /** The lights are the answer here, so they may shine right up to the menu. */
  open?: boolean;
  /** On the road of the first page this picture stands up and doesn't lie. */
  stands?: boolean;
  /** It stands without a round stone under it, such as a word. */
  bare?: boolean;
  /** Its words stand this many pixels higher than its lights, such as the hours around the ring. */
  over?: number;
  /** Made for this one moment. Its memory is given back afterwards. */
  once?: boolean;
};
/** Which picture belongs to the part of the page in the window, and where that part begins, in pixels. */
export type Spot = { scene: Scene; top: number };
/** The camera of Explore: over which place of its map, in pixels from the middle, how high, and how far the floor tilts. */
export type Eye = Pose & { x: number; y: number };
/** What the lights should do. Pages write here, and the engine reads it for each picture. So pages work before the lights are loaded, or without them. */
export const stage = {
  /** The first page: which part is in the window. */
  story: null as null | (() => Spot),
  /** The first page, too: its road, where nothing asks for a flat page. */
  road: null as null | Paved,
  /** Lays the words on that road, for a page that has scrolled to `y`. */
  tip: null as null | ((y: number) => void),
  /** Set by the engine. For a picture that stands: how far its foot is from the top of its part of the page, and how high it is, in pixels. */
  foot: null as null | ((s: Scene) => [foot: number, high: number]),
  /** The disc the mouse is on, in pixels of its part of the page, and where on it, from -1 to 1. Its lights swirl around the mouse. */
  stir: null as null | { x: number; y: number; r: number; at: [x: number, y: number] },
  /** Every other page: one scene, and the lights travel there by themselves. */
  scene: null as null | Scene,
  /** Scenes that will be needed. The engine works them out in quiet moments, so scrolling never has to wait. */
  soon: [] as Scene[],
  secs: 1.6,
  /** The next trip runs as a stream across the window: 1 to the right, -1 to the left. A new page always does. */
  flow: 0,
  /** The clock for lights that land one by one, in seconds. */
  drip: -9,
  /** How many times faster than real that clock runs. A light takes as long to land either way. */
  pace: 1,
  /** Rings and names that travel with the lights of their scene. `top` is where its part of the page begins. */
  rides: new Set<{
    scene: Scene;
    top: () => number;
    go: (
      at: null | ((x: number, y: number, late: number) => [dx: number, dy: number, size: number, ...more: number[]]),
    ) => void;
  }>(),
  /** The names of the things in a picture (`Shape.tags`). For each: where it stands in its part of the page, in pixels, and how large, from 0 to 1. */
  tags: new Set<{
    scene: Scene;
    top: () => number;
    go: (at: { x: number; y: number; size: number }[]) => void;
  }>(),
  /** Goes up when `scene` has to be looked at again. */
  turn: 0,
  /** Where the gate stands, from 0 (left edge) to 1 (right edge). */
  gate: 0,
  /** How far the ring is turned, in radians. */
  spin: 0,
  /** The camera of Explore, or nothing. */
  eye: null as null | Eye,
  /** Set by the engine. Where that camera is right now. Nothing: the lights are still on their way to the map. */
  pose: null as null | Eye,
  /** The pointer, from -1 to 1, and how strongly the lights part for it. */
  mouse: { x: 0, y: 0, on: 0 },
  /** Set by the engine. This scene's shape has changed, so work it out again. */
  forget: null as null | ((s: Scene) => void),
};
export function show(scene: Scene, secs = 1.6, flow = 0) {
  stage.flow = flow;
  stage.scene = scene;
  stage.secs = secs;
  stage.turn++;
}
/** How many checks one light stands for: 1, or 4 on phones and slow computers. */
export const perCell = cell(1);
/** What is drawing: nothing yet, the graphics chip, or a still picture. */
export const drawnCell = cell<'' | 'live' | 'still'>('');
