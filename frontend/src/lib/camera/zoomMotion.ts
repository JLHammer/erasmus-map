/*
 * zoomMotion.ts: how the zoom buttons (ui/CameraControls.tsx) move the camera. The buttons
 * only press and release (the map store's pressZoomButton, releaseZoomButton and
 * glideToDefaultZoom); the camera rig moves the camera every frame with stepZoomButtons,
 * on the same clock as every other camera movement.
 *
 * One movement serves both a tap and a hold, so the zoom starts the moment a button
 * is pressed, with no wait to tell the two apart:
 *
 * - Pressed, it speeds up to ZOOM_BUTTON_SPEED and keeps going while held.
 * - Let go within ZOOM_TAP_SECONDS, it was a tap: it glides on and eases to a stop a
 *   full ZOOM_STEP from where the press started.
 * - Let go after that, it was a hold: it stops where it was let go, with only a
 *   brake too short to see as a glide.
 * - Tapped again while still moving the same way, it adds a step to where it was
 *   going, so quick taps add up.
 *
 * Distances are in zoom steps: 1 is one ZOOM_STEP (twice as close, or twice as far).
 * The caller turns them into altitude and applies the limits.
 *
 * With reduced motion there's no speeding up or slowing down: a press jumps its step
 * at once, a hold zooms on at a steady speed after ZOOM_HOLD_DELAY_SECONDS, and letting
 * go stops it dead.
 *
 * The reset button glides back to the default zoom over ZOOM_RESET_SECONDS instead
 * (resetZoomAltitude), or jumps there with reduced motion.
 */

import type { ZoomDirection, ZoomGlide, ZoomMotion } from "../../types/zoom";
import { easeInOutCubic } from "../easing";
import { clampAltitude, defaultAltitude, ZOOM_STEP } from "./zoom";

/** Full speed, in zoom steps per second: one step every 0.6 s. */
export const ZOOM_BUTTON_SPEED = 1 / 0.6;
/**
 * How fast it speeds up, and slows down to finish a tap's step, in zoom steps per
 * second²: full speed in about 0.15 s.
 */
const ACCELERATION = 11;
/**
 * How fast it stops when a hold is let go, in zoom steps per second²: from full speed in
 * about 0.04 s.
 */
const HOLD_BRAKING = 40;
/** A press let go within this many seconds is a tap, which zooms a full step. */
export const ZOOM_TAP_SECONDS = 0.25;
/** Closer to its stop than this, in zoom steps, it's there. */
const ARRIVED = 1e-4;

/**
 * With reduced motion, how long a button must be held after its jump before it zooms on
 * at a steady speed.
 */
export const ZOOM_HOLD_DELAY_SECONDS = 0.3;

/**
 * A button pressed: a new movement, or, while one is still going the same way, the
 * same movement with one more step to go. A movement the other way is dropped.
 */
export function pressZoom(motion: ZoomMotion | null, direction: ZoomDirection): ZoomMotion {
  if (motion && motion.direction === direction) {
    return {
      ...motion,
      held: true,
      heldFor: 0,
      stopAt: Math.max(motion.stopAt, motion.travelled) + 1,
    };
  }
  return {
    direction,
    travelled: 0,
    speed: 0,
    stopAt: 1,
    held: true,
    heldFor: 0,
    braking: ACCELERATION,
  };
}

/** The button let go: after a tap it finishes its step, after a hold it stops about where it is. */
export function releaseZoom(motion: ZoomMotion): ZoomMotion {
  const tap = motion.heldFor < ZOOM_TAP_SECONDS;
  const braking = tap ? ACCELERATION : HOLD_BRAKING;
  const stoppingAt = motion.travelled + (motion.speed * motion.speed) / (2 * braking);
  return {
    ...motion,
    held: false,
    braking,
    stopAt: tap ? Math.max(motion.stopAt, stoppingAt) : stoppingAt,
  };
}

/**
 * One frame of the movement: how many zoom steps it moves, and the movement to carry
 * on with, or null once it has stopped. `heldFor` counts only the frames it moves, so a
 * press waiting out another flight doesn't turn into a hold.
 */
export function stepZoomMotion(
  motion: ZoomMotion,
  dt: number,
  { instant = false }: { instant?: boolean } = {},
): { steps: number; motion: ZoomMotion | null } {
  if (instant) return stepInstantly(motion, dt);

  const remaining = motion.stopAt - motion.travelled;
  let speed = Math.min(motion.speed + ACCELERATION * dt, ZOOM_BUTTON_SPEED);
  if (!motion.held) {
    // Slows down in time to stop at stopAt.
    speed = Math.min(speed, Math.sqrt(2 * motion.braking * Math.max(remaining, 0)));
    const steps = speed * dt;
    if (steps >= remaining || remaining < ARRIVED) {
      return { steps: Math.max(remaining, 0), motion: null };
    }
    return { steps, motion: { ...motion, speed, travelled: motion.travelled + steps } };
  }
  const steps = speed * dt;
  return {
    steps,
    motion: { ...motion, speed, travelled: motion.travelled + steps, heldFor: motion.heldFor + dt },
  };
}

/**
 * stepZoomMotion with reduced motion: it jumps to its stop, the whole step, on its first
 * frame. Still held after ZOOM_HOLD_DELAY_SECONDS, it zooms on at full speed; let go, it
 * stops dead.
 */
function stepInstantly(motion: ZoomMotion, dt: number) {
  const remaining = motion.stopAt - motion.travelled;
  const heldFor = motion.heldFor + dt;
  if (remaining > 0) {
    if (!motion.held) return { steps: remaining, motion: null };
    return { steps: remaining, motion: { ...motion, travelled: motion.stopAt, heldFor } };
  }
  if (!motion.held) return { steps: 0, motion: null };
  const steps = heldFor > ZOOM_HOLD_DELAY_SECONDS ? ZOOM_BUTTON_SPEED * dt : 0;
  return {
    steps,
    motion: { ...motion, speed: ZOOM_BUTTON_SPEED, travelled: motion.travelled + steps, heldFor },
  };
}

/** How long the reset button's glide back to the default zoom takes, in seconds. */
export const ZOOM_RESET_SECONDS = 0.5;

/**
 * The altitude `elapsed` seconds into the reset button's glide from `from` to `to`.
 * Even in zoom steps (a log scale, like the buttons), easing in and out.
 */
export function resetZoomAltitude(from: number, to: number, elapsed: number) {
  const t = Math.min(Math.max(elapsed / ZOOM_RESET_SECONDS, 0), 1);
  return t === 1 ? to : from * (to / from) ** easeInOutCubic(t);
}

/** What the zoom buttons move: the altitude, and their movement and glide in progress. */
export interface ZoomButtonsState {
  altitude: number;
  zoomMotion: ZoomMotion | null;
  zoomGlide: ZoomGlide | null;
}

/**
 * One frame of the zoom buttons: the reset button's glide, then a press's movement, each
 * inside the zoom limits for `morph` and `aspect`. With `instant` (reduced motion) the
 * glide is over on its first frame and a press jumps (stepZoomMotion). A movement that
 * meets a limit stops there. The caller only calls it while nothing else moves the
 * camera (a view switch or a flight).
 */
export function stepZoomButtons(
  s: ZoomButtonsState,
  dt: number,
  { morph, aspect, instant = false }: { morph: number; aspect: number; instant?: boolean },
): ZoomButtonsState {
  let { altitude, zoomMotion, zoomGlide } = s;
  if (zoomGlide) {
    const from = zoomGlide.from ?? altitude;
    const elapsed = instant ? ZOOM_RESET_SECONDS : zoomGlide.elapsed + dt;
    altitude = resetZoomAltitude(from, defaultAltitude(morph, aspect), elapsed);
    zoomGlide = elapsed >= ZOOM_RESET_SECONDS ? null : { from, elapsed };
  }
  if (zoomMotion) {
    const { steps, motion } = stepZoomMotion(zoomMotion, dt, { instant });
    const factor = ZOOM_STEP ** (zoomMotion.direction === "in" ? -steps : steps);
    const next = clampAltitude(altitude * factor, morph, aspect);
    // At the limit it has nowhere left to go.
    zoomMotion = steps > 0 && next === altitude ? null : motion;
    altitude = next;
  }
  return { altitude, zoomMotion, zoomGlide };
}
