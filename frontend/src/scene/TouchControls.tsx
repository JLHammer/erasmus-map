/*
 * TouchControls: turns touch (and the mouse, for development) into map movement.
 *
 * @use-gesture/react reads the pointers on the canvas: drag deltas, pinch spread,
 * release velocity, and taps vs drags. Each gesture works out the new centre or
 * altitude with the helpers in lib/ and writes it to the store. Nothing here moves
 * the camera: CameraRig reads the store every frame, applies the limits, keeps a
 * flick gliding and places the camera.
 *
 * While a view switch runs (see viewSwitch.ts), drag, pinch and wheel do nothing,
 * so hands on the screen can't fight the animation. The toggle still works.
 *
 * Only touches here, on the scene, stop the idle spin (mapStore's sceneTouchAt), and
 * not one that closes something (mapStore's closingTouch), so the spin keeps turning
 * while a visitor folds a dock or a panel away. A tap still does what it does, but a
 * drag or a pinch moves the map, so then it counts after all. The wheel zooms, like
 * the zoom buttons, without stopping it.
 */

import { useRef } from "react";
import { useThree } from "@react-three/fiber";
import { useGesture } from "@use-gesture/react";

import { useMapStore } from "../hooks/store/mapStore";
import { panCenter, releaseVelocity, STILL, TAP_SLOP_PX } from "../lib/camera/controls";
import { isSwitching } from "../lib/camera/viewSwitch";
import { pinchAltitude, trackpadPinchAltitude, wheelAltitude } from "../lib/camera/zoom";
import { easedMorph } from "../lib/map/morph";

export function TouchControls() {
  const target = useThree((s) => s.gl.domElement);
  const viewportHeight = useThree((s) => s.size.height);
  // Fingers currently down. The touch only ends when the last one lifts.
  const pointers = useRef(new Set<number>());

  const release = (event: PointerEvent) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size === 0) {
      useMapStore.getState().sceneTouchEnd(event.timeStamp);
    }
  };

  useGesture(
    {
      onPointerDown: ({ event }) => {
        pointers.current.add(event.pointerId);
        const s = useMapStore.getState();
        s.sceneTouchStart(event.timeStamp);
        s.setCamera({ flickVelocity: STILL }); // a finger on a gliding globe catches it
      },
      onPointerUp: ({ event }) => release(event),
      onPointerCancel: ({ event }) => release(event),

      onDrag: ({
        event,
        delta: [dx, dy],
        movement: [mx, my],
        last,
        tap,
        pinching,
        cancel,
        velocity,
        direction,
      }) => {
        if (pinching) return cancel();
        if (tap) return;
        const s = useMapStore.getState();
        if (s.closingTouch && Math.hypot(mx, my) > TAP_SLOP_PX) s.claimTouch(event.timeStamp, true);
        if (isSwitching(s)) return;
        s.setCamera({
          center: panCenter(s.center, dx, dy, s.altitude, easedMorph(s), viewportHeight),
        });
        if (last) s.setCamera({ flickVelocity: releaseVelocity(velocity, direction) });
      },

      // Altitude follows the fingers from where the pinch started, so the ground scales with them.
      onPinch: ({ event, da: [spread], first, memo }) => {
        const s = useMapStore.getState();
        if (s.closingTouch) s.claimTouch(event.timeStamp, true);
        if (isSwitching(s)) return; // no memo, so a pinch still going afterwards starts afresh
        const start: { altitude: number; spread: number } =
          first || !memo ? { altitude: s.altitude, spread } : memo;
        s.setCamera({ altitude: pinchAltitude(start.altitude, start.spread, spread) });
        return start;
      },

      onWheel: ({ delta: [, dy], event }) => {
        // The browser sends a trackpad pinch as wheel events with ctrlKey set.
        const trackpadPinch = event.ctrlKey;
        if (trackpadPinch) event.preventDefault(); // or the browser zooms the page
        const s = useMapStore.getState();
        if (isSwitching(s)) return;
        const zoom = trackpadPinch ? trackpadPinchAltitude : wheelAltitude;
        s.setCamera({ altitude: zoom(s.altitude, dy) });
      },
    },
    {
      target,
      eventOptions: { passive: false },
      drag: { filterTaps: true, tapsThreshold: TAP_SLOP_PX },
      // onWheel takes trackpad pinches: they have no finger spread for onPinch to use.
      pinch: { pinchOnWheel: false },
    },
  );

  return null;
}
