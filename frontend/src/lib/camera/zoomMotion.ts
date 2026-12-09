/*
 * zoomMotion.ts: how the zoom buttons (ui/ZoomButtons.tsx) move the camera.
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
 * With reduced motion there's no speeding up or slowing down: a press jumps one step
 * at once, a hold zooms at a steady speed after ZOOM_HOLD_DELAY_MS, and letting go
 * stops it dead.
 *
 * The reset button glides back to the default zoom over ZOOM_RESET_SECONDS instead
 * (resetZoomAltitude), or jumps there with reduced motion.
 */

import type { ZoomDirection, ZoomMotion } from "../../types/zoom";
import { easeInOutCubic } from "../easing";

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
 * With reduced motion, how long a button must be held after its first jump before it
 * zooms on its own, in ms.
 */
export const ZOOM_HOLD_DELAY_MS = 300;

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
 * on with, or null once it has stopped. With `instant` (reduced motion) it goes at
 * full speed while held and stops dead when let go. `heldFor` counts only the frames
 * it moves, so a press waiting out another flight doesn't turn into a hold.
 */
export function stepZoomMotion(
  motion: ZoomMotion,
  dt: number,
  instant = false,
): { steps: number; motion: ZoomMotion | null } {
  if (instant) {
    if (!motion.held) return { steps: 0, motion: null };
    const steps = ZOOM_BUTTON_SPEED * dt;
    return {
      steps,
      motion: { ...motion, speed: ZOOM_BUTTON_SPEED, travelled: motion.travelled + steps },
    };
  }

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
