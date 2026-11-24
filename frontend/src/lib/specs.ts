/*
 * specs.ts: the sums behind the specs readout (ui/DebugPanel.tsx). The probe in the
 * scene (scene/debug/SpecsProbe.tsx) collects the time between frames for half a
 * second at a time, and these turn it into the numbers shown.
 */

/** A frame slower than this is a visible stutter: below 30 frames per second. */
export const SLOW_FRAME_MS = 1000 / 30;

export interface FrameSummary {
  fps: number;
  /** Average and slowest time between two frames, in ms. */
  frameMs: number;
  worstFrameMs: number;
  /** Frames slower than SLOW_FRAME_MS. */
  slowFrames: number;
}

/** The frame rate and frame times from the times between frames, in ms. */
export function summarizeFrames(intervalsMs: readonly number[]): FrameSummary {
  if (intervalsMs.length === 0) return { fps: 0, frameMs: 0, worstFrameMs: 0, slowFrames: 0 };
  const totalMs = intervalsMs.reduce((sum, ms) => sum + ms, 0);
  return {
    fps: totalMs > 0 ? (intervalsMs.length * 1000) / totalMs : 0,
    frameMs: totalMs / intervalsMs.length,
    worstFrameMs: Math.max(...intervalsMs),
    slowFrames: intervalsMs.filter((ms) => ms > SLOW_FRAME_MS).length,
  };
}

/** The average, or null for no values (e.g. no GPU timings yet). */
export function average(values: readonly number[]): number | null {
  return values.length === 0 ? null : values.reduce((sum, v) => sum + v, 0) / values.length;
}

/** Bytes as MB, rounded. */
export function toMegabytes(bytes: number) {
  return Math.round(bytes / (1024 * 1024));
}

/** How long the page has been open: "45 s", "12 min", "3 h 05 min". */
export function formatUptime(ms: number) {
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")} min`;
}
