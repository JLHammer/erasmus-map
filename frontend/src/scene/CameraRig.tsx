/*
 * CameraRig: Camera movement. It also moves the map over to make room for the news
 * drawer (lib/overlay/newsDrawer.ts), in step with the page's slide.
 */

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";

import { useMapStore } from "../hooks/store/mapStore";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { clampSpot, MAX_FRAME_SECONDS, panCenter, stepFlick, STILL } from "../lib/camera/controls";
import {
  idleSpinSpeed,
  maySpin,
  spinCenter,
  spinLatitude,
  spinStartsAt,
} from "../lib/camera/idleSpin";
import { stepViewSwitch } from "../lib/camera/viewSwitch";
import { stepZoomButtons } from "../lib/camera/zoomMotion";
import { endlessMeridian } from "../lib/map/endlessMap";
import { FADE_IN_SECONDS, FADE_OUT_SECONDS, fadeToward } from "../lib/map/fade";
import { toFrame } from "../lib/map/geo";
import { easedMorph, isMorphing, placeCamera } from "../lib/map/morph";
import {
  applyViewShift,
  followNewsDrawer,
  mapAspect,
  viewShiftPx,
} from "../lib/overlay/newsDrawer";
import { skyDate } from "../lib/sky/skyTime";
import type { Flight } from "../types/map";

/**
 * Negative: runs before the default 0 without taking over rendering, which positive
 * priorities do.
 */
const PRIORITY = -1;

interface CameraRigProps {
  /** The news drawer is open (see useNewsDrawerOpen), so the map makes room for it. */
  newsDrawerOpen: boolean;
}

export function CameraRig({ newsDrawerOpen }: CameraRigProps) {
  // The view switch's current flight. Only this component steps it, so it lives here, not
  // in the store.
  const flight = useRef<Flight | null>(null);
  // The idle spin's switch as of the last frame, so switching it on starts the spin
  // straight away (the store's spinNowAt, see spinStartsAt). A reload with it already on
  // waits as usual. Switching back from 2D to 3D counts as switching it on, so a spin
  // that's on carries on once the globe has folded back.
  const spinWasOn = useRef(useSettingsStore.getState().idleSpin);
  const viewWas = useRef(useMapStore.getState().view);
  // How long the current spin has lasted, in seconds; 0 while not spinning.
  const spunFor = useRef(0);
  // How visible the map is (0–1), for the fade round a reduced-motion cut.
  const cutFade = useRef(1);
  // The news drawer's progress as the page last had it, 0 = shut, 1 = open; NaN until
  // the first frame reads it (followNewsDrawer).
  const drawer = useRef(Number.NaN);

  useFrame(({ camera, gl, size }, delta) => {
    const dt = Math.min(delta, MAX_FRAME_SECONDS);
    const s = useMapStore.getState();
    const now = performance.now();
    const { idleSpin: spinOn, reduceMotion, endlessMap } = useSettingsStore.getState();
    drawer.current = followNewsDrawer(drawer.current, newsDrawerOpen);
    const viewShift = viewShiftPx(drawer.current, size.width);
    // The space beside the drawer, which the zoom and pan limits keep the map inside.
    const aspect = mapAspect(size.width, size.height, viewShift);
    const backToGlobe = s.view === "globe" && viewWas.current === "flat";
    const spinNow = spinOn && (!spinWasOn.current || backToGlobe);
    if (spinNow) useMapStore.setState({ spinNowAt: now });
    const spinNowAt = spinNow ? now : s.spinNowAt;
    spinWasOn.current = spinOn;
    viewWas.current = s.view;

    let { center, altitude, morphProgress, centralMeridian, originLat, flickVelocity, returnTo } =
      s;
    let { switchPath, lastSwitchPath, zoomMotion, zoomGlide } = s;
    let spinning = false;
    const cutting = reduceMotion && isMorphing(s);
    const seconds = cutting ? FADE_OUT_SECONDS : FADE_IN_SECONDS;
    const visible = fadeToward(cutFade.current, cutting ? 0 : 1, dt, seconds);
    if (visible !== cutFade.current) {
      cutFade.current = visible;
      // The canvas's parent, so the chips and the activity panel (HtmlOverlay) fade along.
      const map = gl.domElement.parentElement;
      if (map) map.style.opacity = String(visible);
    }
    // The cut waits until the map has faded out.
    const waiting = cutting && visible > 0;
    const step = waiting
      ? null
      : stepViewSwitch(s, flight.current, dt, aspect, reduceMotion, endlessMap);
    flight.current = step?.flight ?? null;

    if (step) {
      ({ center, altitude, morphProgress, centralMeridian, originLat, returnTo } = step);
      ({ switchPath, lastSwitchPath } = step);
    } else if (reduceMotion) {
      flickVelocity = STILL;
    } else if (!s.isTouching && (flickVelocity.x !== 0 || flickVelocity.y !== 0)) {
      const glide = stepFlick(flickVelocity, dt);
      center = panCenter(center, glide.dx, glide.dy, altitude, easedMorph(s), size.height);
      flickVelocity = glide.stopped ? STILL : glide.velocity;
    } else if (spinOn && maySpin(s)) {
      const speed = idleSpinSpeed(now - spinStartsAt(s.sceneTouchAt, spinNowAt));
      if (speed > 0) {
        spinning = true;
        center = spinCenter(
          center,
          speed,
          dt,
          spinLatitude(skyDate(s.skyTimeOffsetMs)),
          spunFor.current,
        );
      }
    }
    spunFor.current = spinning ? spunFor.current + dt : 0;
    // The zoom buttons, which may move the camera while the idle spin turns it. Like a
    // pinch, they wait while a switch or a flight moves the camera, and while a reduced
    // motion cut fades out before it.
    if (!step && !waiting && (zoomMotion || zoomGlide)) {
      const zoomed = stepZoomButtons({ altitude, zoomMotion, zoomGlide }, dt, {
        morph: easedMorph(s),
        aspect,
        instant: reduceMotion,
      });
      if (zoomed.altitude !== altitude) flickVelocity = STILL;
      ({ altitude, zoomMotion, zoomGlide } = zoomed);
    }
    // Only when it changes, as the spin button re-renders on it.
    if (spinning !== s.spinning) useMapStore.setState({ spinning });

    // Before the limits, whose left and right edges are measured from it.
    centralMeridian = endlessMeridian(
      { view: s.view, morphProgress, center, centralMeridian },
      endlessMap,
    );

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
      zoomMotion !== s.zoomMotion ||
      zoomGlide !== s.zoomGlide ||
      returnTo !== s.returnTo ||
      viewShift !== s.viewShiftPx ||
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
        zoomMotion,
        zoomGlide,
        returnTo,
        viewShiftPx: viewShift,
      });
    }

    applyViewShift(camera, size.width, size.height, viewShift);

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
