/*
 * MapScene: the 3D canvas and everything in it: the globe, the map lines, labels and
 * pins, the sky (sun, moon, stars, atmosphere), the camera and the touch controls.
 */

import { lazy, Suspense } from "react";
import { Canvas } from "@react-three/fiber";

import { useMapLocations } from "../hooks/queries/useActivities";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { useNewsDrawerOpen } from "../hooks/useNewsDrawerOpen";
import { CAMERA_FOV } from "../lib/camera/zoom";
import { theme } from "../styles/theme";
import { ActivityChips } from "../ui/ActivityChips";
import { ActivityPanel } from "../ui/ActivityPanel";
import { ErrorBoundary } from "../ui/ErrorBoundary";
import { BackgroundTap } from "./BackgroundTap";
import { CameraRig } from "./CameraRig";
import { Atmosphere } from "./effects/Atmosphere";
import { Moon } from "./effects/Moon";
import { Stars } from "./effects/Stars";
import { Sun } from "./effects/Sun";
import { GeoLines } from "./GeoLines";
import { Globe } from "./Globe";
import { Graticule } from "./Graticule";
import { Labels } from "./Labels";
import { Pins } from "./Pins";
import { ReloadOnContextLoss } from "./ReloadOnContextLoss";
import { SunTime } from "./SunTime";
import { TouchControls } from "./TouchControls";

/** No locations yet: still loading, or Sanity unreachable at startup. */
const NO_LOCATIONS: never[] = [];

/**
 * Natural Earth 1:50m lines, prepared for the map (see README, Credits): simplified
 * for most zooms, and in full for close ones (lib/map/lineDetail.ts).
 */
const COASTLINES = { url: "/geo/coastlines-low.json", detailUrl: "/geo/coastlines.json" };
const BORDERS = { url: "/geo/borders-low.json", detailUrl: "/geo/borders.json" };

// Starts the downloads when this file is imported, before the Canvas first renders.
GeoLines.preload(COASTLINES.url, COASTLINES.detailUrl);
GeoLines.preload(BORDERS.url, BORDERS.detailUrl);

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
  // Two of the dock's switches (lib/overlay/settings.ts). The other layers read their own.
  const showBorders = useSettingsStore((s) => s.borders);
  const showCoastlines = useSettingsStore((s) => s.coastlines);
  const newsDrawerOpen = useNewsDrawerOpen();

  return (
    <ErrorBoundary>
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
        {/* Their own boundaries: the globe doesn't wait for the stars or the moon. */}
        <Suspense fallback={null}>
          <Stars />
        </Suspense>
        <Sun />
        <Suspense fallback={null}>
          <Moon />
        </Suspense>
        {/* One boundary, so the lines never show before the globe that hides their far side. */}
        <Suspense fallback={null}>
          <Globe />
          <Atmosphere />
          {/* Before the coastlines, so it sits under them. */}
          <Graticule />
          <SunTime />
          <GeoLines
            {...COASTLINES}
            color={theme.colors.coastline}
            opacity={0.5}
            lineWidth={1}
            visible={showCoastlines}
          />
          <GeoLines
            {...BORDERS}
            color={theme.colors.border}
            opacity={0.6}
            lineWidth={1}
            visible={showBorders}
          />
          <Labels locations={locations} />
          <Pins locations={locations} />
        </Suspense>
        {/* A tap that hits no pin collapses the expanded location (instead of onPointerMissed). */}
        <BackgroundTap />
        <CameraRig newsDrawerOpen={newsDrawerOpen} />
        {/* HTML overlays for the expanded location (see HtmlOverlay). */}
        <ActivityChips locations={locations} />
        <ActivityPanel locations={locations} />
        <TouchControls />
        <ReloadOnContextLoss />
        {/* Debug tools, e.g. the specs probe and where the globe is cut open (scene/debug/). */}
        {DebugScene && (
          <Suspense fallback={null}>
            <DebugScene />
          </Suspense>
        )}
      </Canvas>
    </ErrorBoundary>
  );
}
