/*
 * zoom.ts: types for the zoom buttons' movement (lib/camera/zoom.ts, lib/camera/zoomMotion.ts,
 * ui/CameraControls.tsx). The camera rig steps both every frame, from the map store.
 */

/** Which zoom button: closer or further away. */
export type ZoomDirection = "in" | "out";

/** The zoom buttons' movement in progress: a tap's step, or a hold that keeps going. */
export interface ZoomMotion {
  direction: ZoomDirection;
  /** Zoom steps moved since this movement began. */
  travelled: number;
  /** Zoom steps per second, never negative. */
  speed: number;
  /** Where it stops once let go, in zoom steps from where it began. Ignored while held. */
  stopAt: number;
  held: boolean;
  /** Seconds since the latest press, while held: whether letting go is a tap or ends a hold. */
  heldFor: number;
  /** How fast it slows down once let go, in zoom steps per second². */
  braking: number;
}

/** The reset button's glide back to the default zoom (resetZoomAltitude). */
export interface ZoomGlide {
  /** The altitude it started from: null until the camera is free to move. */
  from: number | null;
  /** Seconds into the glide. */
  elapsed: number;
}
