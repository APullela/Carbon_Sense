import { cell } from '../env';
import type { Maker } from './figures';
import type { Pose } from './floor';
import type { Shape, View } from './shapes';
export type Scene = {
  shape: (v: View) => Shape;
  /** The same picture as a real thing that stands on the first page. */
  real?: Maker;
  /** How far the camera flies through the lights on the way in. */
  fly?: number;
  /** This picture turns with `stage.spin`. */
  turns?: boolean;
  /** The gate is part of this picture. */
  gate?: boolean;
  /** The lights are the answer here, so they may shine right up to the menu. */
  open?: boolean;
  /** Made for this one moment. Its memory is given back afterwards. */
  once?: boolean;
};
/** Which picture belongs to the part of the page in the window, and where that part begins, in pixels. */
export type Spot = { scene: Scene; top: number };
/** The camera of Explore: over which place of its map, in pixels from the middle, how high, and how far the floor tilts. */
export type Eye = Pose & { x: number; y: number };
/** The first page at one moment. In pixels, but for `lift`, which is in window heights. */
export type Lying = {
  /** Which place on the page is at the lower edge of the window, now and a moment ago. */ near: number;
  before: number;
  /** Where each section begins. */ tops: number[];
  /** Which picture the lights are in, and how far they are on the way to the next one, now and a moment ago. */ i: number;
  way: number;
  then: number;
  dim: number;
  /** The boxes of words in the window. */ up: Float32Array;
  low: Float32Array;
  /** How high the menu is, in pixels. Everything goes out below it. */ bar: number;
  /** The group of lights somebody points at, and how much higher it is. */ lift: [x: number, down: number, up: number];
};
/** What the lights should do. Pages write here, and the engine reads it for each picture. So pages work before the lights are loaded, or without them. */
export const stage = {
  /** The first page: which part is in the window. */
  story: null as null | (() => Spot),
  /** The first page as one long page in 3D. Nothing: it is flat, or somebody is on another page. */
  ride: null as null | {
    /** How it lies in the picture of this moment. Whoever asks first moves it, so words and lights always agree. */
    at: (t: number) => Lying;
    scenes: Scene[];
    rooms: HTMLElement[];
    /** One window height, in pixels. On a phone it stays the same while the address bar comes and goes. */
    H: () => number;
    /** The place on the page under a spot of the window, in pixels: from its left edge, and down the page. `high`: at that height over it. */
    under: (x: number, y: number, high?: number) => { x: number; y: number };
  },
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
    go: (at: null | ((x: number, y: number, late: number) => [dx: number, dy: number, size: number])) => void;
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
  /** Set by the engine. Which light is under this spot of the window? */
  pick: null as null | ((x: number, y: number, reach?: number) => number),
  /** Set by the engine. This scene's shape has changed, so work it out again. */
  forget: null as null | ((s: Scene) => void),
  /** Set by the engine. Where does a place in the picture lie in the window? */
  place: null as null | ((x: number, y: number, z?: number) => { x: number; y: number; near: number }),
};
export function show(scene: Scene, secs = 1.6, flow = 0) {
  stage.flow = flow;
  stage.scene = scene;
  stage.secs = secs;
  stage.turn++;
}
/** On the first page: in which section the lights have landed. Empty: they are on their way. Null: the page is flat, and they always are where you are. */
export const landedCell = cell<string | null>(null);
/** How many checks one light stands for: 1, or 4 on phones and slow computers. */
export const perCell = cell(1);
/** What is drawing: nothing yet, the graphics chip, or a still picture. */
export const drawnCell = cell<'' | 'live' | 'still'>('');
