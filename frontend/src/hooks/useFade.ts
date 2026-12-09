import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";

import { stepFade } from "../lib/map/fade";
import { useSettingsStore } from "./store/settingsStore";

/**
 * How visible a layer is (0–1) as it's switched on and off (see lib/map/fade.ts): read
 * the ref in useFrame and multiply the opacity by it. It starts at its end, so
 * nothing fades on load. Only for use inside the Canvas.
 *
 * Call it before the component's own useFrame: callbacks run in the order they're
 * registered, so that one gets this frame's value.
 */
export function useFade(on: boolean): Readonly<RefObject<number>> {
  const fade = useRef(on ? 1 : 0);
  useFrame((_, delta) => {
    const { reduceMotion } = useSettingsStore.getState();
    fade.current = stepFade(fade.current, on, delta, reduceMotion);
  });
  return fade;
}
