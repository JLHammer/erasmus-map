import { lazy, Suspense } from "react";

import { useBackgroundRefresh } from "./hooks/queries/useBackgroundRefresh";
import { useLanguageSync } from "./hooks/useLanguageSync";
import { useTouchTracking } from "./hooks/useTouchTracking";
import { MapScene } from "./scene/MapScene";
import { CreditsButton } from "./ui/CreditsButton";
import { CreditsPanel } from "./ui/CreditsPanel";
import { Dock } from "./ui/Dock";
import { DockButton } from "./ui/DockButton";
import { InfoButton } from "./ui/InfoButton";
import { InfoPanel } from "./ui/InfoPanel";
import { LanguageToggle } from "./ui/LanguageToggle";
import { NewsButton } from "./ui/NewsButton";
import { NewsPanel } from "./ui/NewsPanel";
import { SettingsButton } from "./ui/SettingsButton";
import { SettingsPanel } from "./ui/SettingsPanel";
import { ViewToggle } from "./ui/ViewToggle";

// The bug button and the debug panel, loaded only in builds that have them
// (__DEBUG_TOOLS__ in vite.config.ts).
const DebugButton = __DEBUG_TOOLS__
  ? lazy(() => import("./ui/DebugButton").then((m) => ({ default: m.DebugButton })))
  : null;
const DebugPanel = __DEBUG_TOOLS__
  ? lazy(() => import("./ui/DebugPanel").then((m) => ({ default: m.DebugPanel })))
  : null;

function App() {
  useBackgroundRefresh();
  useLanguageSync();
  useTouchTracking();

  return (
    <>
      <MapScene />
      <InfoButton />
      <NewsButton />
      <LanguageToggle />
      <InfoPanel />
      <NewsPanel />
      <ViewToggle />
      <SettingsButton />
      <SettingsPanel />
      <CreditsButton />
      <CreditsPanel />
      <Dock />
      <DockButton />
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
