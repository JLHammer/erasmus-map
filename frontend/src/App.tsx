import { lazy, Suspense } from "react";

import { useBackgroundRefresh } from "./hooks/queries/useBackgroundRefresh";
import { useIdleReset } from "./hooks/useIdleReset";
import { useLanguageSync } from "./hooks/useLanguageSync";
import { useNewsDrawerSync } from "./hooks/useNewsDrawerSync";
import { useReduceMotionSync } from "./hooks/useReduceMotionSync";
import { useTouchTracking } from "./hooks/useTouchTracking";
import { MapScene } from "./scene/MapScene";
import { AccessibilityButton } from "./ui/AccessibilityButton";
import { AccessibilityPanel } from "./ui/AccessibilityPanel";
import { CameraControls } from "./ui/CameraControls";
import { CreditsButton } from "./ui/CreditsButton";
import { CreditsPanel } from "./ui/CreditsPanel";
import { Dock } from "./ui/Dock";
import { DockButton } from "./ui/DockButton";
import { InfoButton } from "./ui/InfoButton";
import { InfoPanel } from "./ui/InfoPanel";
import { LanguageToggle } from "./ui/LanguageToggle";
import { MapStatus } from "./ui/MapStatus";
import { NewsButton } from "./ui/NewsButton";
import { NewsPanel } from "./ui/NewsPanel";
import { ScaleBar } from "./ui/ScaleBar";
import { SettingsButton } from "./ui/SettingsButton";
import { SettingsPanel } from "./ui/SettingsPanel";
import { SkyCalendar } from "./ui/SkyCalendar";
import { ViewToggle } from "./ui/ViewToggle";

// Debug for dev
// (__DEBUG_TOOLS__ in vite.config.ts).
const DebugButton = __DEBUG_TOOLS__
  ? lazy(() => import("./ui/DebugButton").then((m) => ({ default: m.DebugButton })))
  : null;
const DebugPanel = __DEBUG_TOOLS__
  ? lazy(() => import("./ui/DebugPanel").then((m) => ({ default: m.DebugPanel })))
  : null;

function App() {
  useBackgroundRefresh();
  useIdleReset();
  useLanguageSync();
  useNewsDrawerSync();
  useReduceMotionSync();
  useTouchTracking();

  return (
    <>
      <MapScene />
      <ScaleBar />
      <Dock side="left" />
      <DockButton side="left" />
      <Dock side="right" />
      <DockButton side="right" />
      <InfoButton />
      <NewsButton />
      <LanguageToggle />
      <InfoPanel />
      <NewsPanel />
      <ViewToggle />
      <CameraControls />
      <MapStatus />
      <SkyCalendar />
      <AccessibilityButton />
      <AccessibilityPanel />
      <SettingsButton />
      <SettingsPanel />
      <CreditsButton />
      <CreditsPanel />
      {DebugButton && DebugPanel && (
        <Suspense fallback={null}>
          <DebugButton />
          <DebugPanel />
        </Suspense>
      )}
    </>
  );
}

export default App;
