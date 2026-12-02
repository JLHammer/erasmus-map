import type { ScreenBox } from "./screen";

/** The lines of the map seams overlay (scene/debug/MapSeams.tsx). */
export type SeamLine = "cut" | "centralMeridian" | "imageEdge" | "primeMeridian";

/** How the app runs, measured over the last half second by scene/debug/SpecsProbe.tsx. */
export interface FrameSpecs {
  fps: number;
  /** Average and slowest time between two frames. */
  frameMs: number;
  worstFrameMs: number;
  /**
   * Frames slower than SLOW_FRAME_MS (lib/specs.ts): in the last half second, and since
   * the probe started.
   */
  slowFrames: number;
  slowFramesTotal: number;
  framesTotal: number;
  /** JavaScript time per frame: the useFrame callbacks and handing the frame to the GPU. */
  cpuMs: number;
  /** GPU time per frame, or null where the browser has no GPU timer. */
  gpuMs: number | null;
  /** Per frame, from three.js's renderer.info. */
  drawCalls: number;
  triangles: number;
  lines: number;
  points: number;
  /** Held on the GPU right now. */
  geometries: number;
  textures: number;
  shaders: number;
  /** The JavaScript heap in MB, or null outside Chrome. */
  heapUsedMb: number | null;
  heapLimitMb: number | null;
  /** How long the page has been open, in ms: a slow leak shows as memory growing with it. */
  uptimeMs: number;
  /** The canvas in CSS pixels, the pixel ratio it's drawn at, and the pixels drawn. */
  canvasWidth: number;
  canvasHeight: number;
  dpr: number;
  bufferWidth: number;
  bufferHeight: number;
}

/** The part of FrameSpecs worked out from the times between frames (lib/specs.ts). */
export type FrameSummary = Pick<FrameSpecs, "fps" | "frameMs" | "worstFrameMs" | "slowFrames">;

/** What the screen and the graphics card are, read once when the probe starts. */
export interface DeviceSpecs {
  gpu: string;
  webgl: string;
  maxTextureSize: number;
  /** The screen in CSS pixels, and at its own pixel ratio. */
  screenWidth: number;
  screenHeight: number;
  screenDpr: number;
  /** null where the browser doesn't tell. */
  cpuCores: number | null;
  memoryGb: number | null;
}

/**
 * The tools the debug panel switches on and off. pauseIdleReset holds off the idle
 * reset (hooks/useIdleReset.ts) through window.__pauseIdleReset, which it listens to.
 */
export type DebugTool = "specs" | "mapSeams" | "tapTargets" | "nameBoxes" | "pauseIdleReset";

/**
 * A box the names on the map (scene/Labels.tsx) were placed around this frame, for the
 * name boxes overlay (scene/debug/NameBoxes.tsx):
 * - ui: kept free for an open panel or a control over the map, before any name is placed.
 * - marker: kept free for a pin or cluster, the same way.
 * - placed: a name that got its place.
 * - leftOut: a name on screen that had no room, and fades out.
 */
export interface NameBox {
  kind: "ui" | "marker" | "placed" | "leftOut";
  box: ScreenBox;
}
