import { lazy, Suspense, useEffect } from "react";
import { Canvas } from "@react-three/fiber";

import { useMapLocations } from "../hooks/queries/useActivities";
import { useMapStore } from "../hooks/store/mapStore";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { CAMERA_FOV } from "../lib/zoom";
import { theme } from "../styles/theme";
import { ActivityChips } from "../ui/ActivityChips";
import { InfoBox } from "../ui/InfoBox";
import { BackgroundTap } from "./BackgroundTap";
import { CameraRig } from "./CameraRig";
import { Atmosphere } from "./effects/Atmosphere";
import { Stars } from "./effects/Stars";
import { GeoLines } from "./GeoLines";
import { Globe } from "./Globe";
import { Graticule } from "./Graticule";
import { Labels } from "./Labels";
import { Pins } from "./Pins";
import { ReloadOnContextLoss } from "./ReloadOnContextLoss";
import { SceneErrorBoundary } from "./SceneErrorBoundary";
import { TouchControls } from "./TouchControls";

/** No locations yet: still loading, or Sanity unreachable at startup. */
const NO_LOCATIONS: never[] = [];

/** Natural Earth 1:50m lines, prepared for the map (see README, Credits). */
const COASTLINES_URL = "/geo/coastlines.json";
const BORDERS_URL = "/geo/borders.json";

// Starts the downloads when this file is imported, before the Canvas first renders.
GeoLines.preload(COASTLINES_URL);
GeoLines.preload(BORDERS_URL);

/**
 * The debug tools in the scene (scene/debug/), loaded only in builds that have them
 * (__DEBUG_TOOLS__ in vite.config.ts).
 */
const DebugScene = __DEBUG_TOOLS__
  ? lazy(() => import("./debug/DebugScene").then((m) => ({ default: m.DebugScene })))
  : null;

export function MapScene() {
  // Fetched out here and passed in, so the data doesn't depend on the Canvas's own React tree.
  const { data: locations = NO_LOCATIONS } = useMapLocations();
  // The dock's switches (lib/settings.ts).
  const showPins = useSettingsStore((s) => s.pins);
  const showLabels = useSettingsStore((s) => s.labels);
  const showBorders = useSettingsStore((s) => s.borders);
  const showCoastlines = useSettingsStore((s) => s.coastlines);
  // With the pins hidden, the city names (which belong to the pins), the chips and
  // the info box go too, and an expanded location collapses.
  const pinned = showPins ? locations : NO_LOCATIONS;
  useEffect(() => {
    if (!showPins) useMapStore.getState().expandLocation(null);
  }, [showPins]);

  return (
    <SceneErrorBoundary>
      <Canvas
        // CameraRig places the camera every frame, so no starting position here.
        camera={{ fov: CAMERA_FOV, near: 0.01, far: 100 }}
        dpr={[1, 2]}
        // No tone mapping, so the theme colours come out exactly as written.
        flat
        // Drag and pinch move the map, never the page (no browser scroll or page zoom).
        style={{ touchAction: "none" }}
      >
        <color attach="background" args={[theme.colors.background]} />
        {/* Its own boundary: the globe doesn't wait for the stars. */}
        <Suspense fallback={null}>
          <Stars />
        </Suspense>
        {/* One boundary, so the lines never show before the globe that hides their far side. */}
        <Suspense fallback={null}>
          <Globe />
          <Atmosphere />
          {/* Before the coastlines, so it sits under them. */}
          <Graticule />
          <GeoLines
            url={COASTLINES_URL}
            color={theme.colors.coastline}
            opacity={0.5}
            lineWidth={1}
            visible={showCoastlines}
          />
          <GeoLines
            url={BORDERS_URL}
            color={theme.colors.border}
            opacity={0.6}
            lineWidth={1}
            visible={showBorders}
          />
          {showLabels && <Labels locations={pinned} />}
          <Pins locations={pinned} />
        </Suspense>
        {/* A tap that hits no pin collapses the expanded location (instead of onPointerMissed). */}
        <BackgroundTap />
        <CameraRig />
        {/* HTML overlays for the expanded location (see HtmlOverlay). */}
        <ActivityChips locations={pinned} />
        <InfoBox locations={pinned} />
        <TouchControls />
        <ReloadOnContextLoss />
        {/* Debug tools, e.g. the specs probe and where the globe is cut open (see scene/debug/). */}
        {DebugScene && (
          <Suspense fallback={null}>
            <DebugScene />
          </Suspense>
        )}
      </Canvas>
    </SceneErrorBoundary>
  );
}
