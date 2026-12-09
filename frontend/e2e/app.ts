// The app's own modules, for the code the scripts run inside the page. Node never runs
// this file: openMap imports it in the page, from the dev server, onto window.__app.
//
// After a file changes, Vite serves it as e.g. mapStore.ts?t=123 and writes that same
// ?t= into every import of it, these included. So these are the very modules the app
// is running, with its store state and its query cache, not a second copy. And as the
// paths are written out, tsc checks each one.
import { useLanguageStore } from "../src/hooks/store/languageStore.ts";
import { groupByLocation } from "../src/lib/markers/locations.ts";
import { activitiesQueryOptions, type Activity } from "../src/sanity/groq/activities.ts";
import { queryClient } from "../src/sanity/queryClient.ts";

export { useMapStore } from "../src/hooks/store/mapStore.ts";
export { useSettingsStore } from "../src/hooks/store/settingsStore.ts";
export { HOME } from "../src/lib/map/geo.ts";
export { kmPerPixel, latAtScreenY, scaleBarLength } from "../src/lib/map/mapScale.ts";
export { scaleBarScreenY } from "../src/lib/overlay/scaleBarPlace.ts";
export { SCALE_BAR_WIDE_SCREEN_PX } from "../src/lib/overlay/placement.ts";
export { theme } from "../src/styles/theme.ts";
export { easedMorph } from "../src/lib/map/morph.ts";
export { subsolarPoint } from "../src/lib/sky/sun.ts";
export { GLOBE_ALTITUDE } from "../src/lib/camera/zoom.ts";
export { sublunarPoint } from "../src/lib/sky/moon.ts";

/**
 * The places the map puts pins, as useMapLocations makes them: the activities in the
 * chosen language from the app's own cache, grouped by location. Waits for them if
 * they haven't loaded yet.
 */
export async function mapLocations() {
  const language = useLanguageStore.getState().language;
  return groupByLocation<Activity>(
    await queryClient.ensureQueryData(activitiesQueryOptions(language)),
  );
}
