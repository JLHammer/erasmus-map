/*
 * CameraRig: the one place the camera moves.
 *
 * Every frame it reads the store, runs a view switch if one is under way (fly
 * out, unfold, fly back in: see viewSwitch.ts) or otherwise keeps a flick
 * gliding (stepFlick) or turns the idle globe (idleSpin.ts), applies the zoom and pan limits for the current morph, writes the
 * result back and places the camera. It runs before the default useFrame priority, so the
 * globe and pins draw with this frame's morph.
 */

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";

import { useMapStore } from "../hooks/store/mapStore";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { clampSpot, panCenter, stepFlick, STILL } from "../lib/controls";
import { toFrame } from "../lib/geo";
import { idleSpinSpeed, maySpin, spinCenter, spinStartsAt } from "../lib/idleSpin";
import { easedMorph, placeCamera } from "../lib/morph";
import { REDUCED_MOTION } from "../lib/motion";
import { stepViewSwitch } from "../lib/viewSwitch";
import type { Flight } from "../types/map";

/** Longest step one frame may take, so the first frame after a stall (e.g. a hidden tab) doesn't jump. */
const MAX_DT = 0.1;

/** Negative: runs before the default 0 without taking over rendering, which positive priorities do. */
const PRIORITY = -1;

export function CameraRig() {
  // The view switch's current flight. Only this component steps it, so it lives here, not in the store.
  const flight = useRef<Flight | null>(null);
  // The idle spin's switch as of the last frame, and when it was last switched on,
  // so switching it on starts the spin straight away (see spinStartsAt). A reload
  // with it already on waits as usual.
  const spinWasOn = useRef(useSettingsStore.getState().idleSpin);
  const spinSwitchedOnAt = useRef<number | null>(null);

  useFrame(({ camera, size }, delta) => {
    const dt = Math.min(delta, MAX_DT);
    const aspect = size.width / size.height;
    const s = useMapStore.getState();
    const now = performance.now();
    const spinOn = useSettingsStore.getState().idleSpin;
    if (spinOn && !spinWasOn.current) spinSwitchedOnAt.current = now;
    spinWasOn.current = spinOn;

    let { center, altitude, morphProgress, centralMeridian, originLat, flickVelocity, returnTo } =
      s;
    let { switchPath, lastSwitchPath } = s;
    const step = stepViewSwitch(s, flight.current, dt, aspect, REDUCED_MOTION);
    flight.current = step?.flight ?? null;

    if (step) {
      ({ center, altitude, morphProgress, centralMeridian, originLat, returnTo } = step);
      ({ switchPath, lastSwitchPath } = step);
    } else if (!s.isTouching && (flickVelocity.x !== 0 || flickVelocity.y !== 0)) {
      const glide = stepFlick(flickVelocity, dt);
      center = panCenter(center, glide.dx, glide.dy, altitude, easedMorph(s), size.height);
      flickVelocity = glide.stopped ? STILL : glide.velocity;
    } else if (!REDUCED_MOTION && spinOn && maySpin(s)) {
      const speed = idleSpinSpeed(now - spinStartsAt(s.lastTouchAt, spinSwitchedOnAt.current));
      if (speed > 0) center = spinCenter(center, speed, dt);
    }

    // The limits change during the morph, so they apply every frame, not only on input.
    const morph = easedMorph({ morphProgress });
    // Not while following a view switch's path, which is already where it should be:
    // the pan limits would push the camera off the user's spot.
    if (!step?.followsPath) {
      ({ center, altitude } = clampSpot({ center, altitude }, morph, aspect, centralMeridian));
    }

    const changed =
      morphProgress !== s.morphProgress ||
      centralMeridian !== s.centralMeridian ||
      originLat !== s.originLat ||
      switchPath !== s.switchPath ||
      lastSwitchPath !== s.lastSwitchPath ||
      altitude !== s.altitude ||
      flickVelocity !== s.flickVelocity ||
      returnTo !== s.returnTo ||
      center.lat !== s.center.lat ||
      center.lng !== s.center.lng;
    if (changed) {
      s.setCamera({
        center,
        altitude,
        morphProgress,
        centralMeridian,
        originLat,
        switchPath,
        lastSwitchPath,
        flickVelocity,
        returnTo,
      });
    }

    // The scene is laid out in the projection frame (see toFrame), so the camera is too.
    placeCamera(
      camera,
      toFrame(center.lat, center.lng, { centralMeridian, originLat }),
      altitude,
      morph,
    );
  }, PRIORITY);

  return null;
}
