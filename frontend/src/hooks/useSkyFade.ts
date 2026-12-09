import { atmosphereFade } from "../lib/map/atmosphere";
import { easedMorph } from "../lib/map/morph";
import { useMapStore } from "./store/mapStore";
import { useSettingsStore } from "./store/settingsStore";
import { useFade } from "./useFade";

/**
 * How visible a part of the sky is (0–1) this frame: it fades out with the atmosphere
 * as the globe unfolds, and with its dock switch (`setting`, see useFade). Returns a
 * function to call inside useFrame. Call the hook before the component's own useFrame,
 * as with useFade.
 */
export function useSkyFade(setting: "sun" | "moon" | "stars") {
  const switchFade = useFade(useSettingsStore((s) => s[setting]));
  return () => atmosphereFade(easedMorph(useMapStore.getState())) * switchFade.current;
}
