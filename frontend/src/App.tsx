import { useBackgroundRefresh } from "./hooks/queries/useBackgroundRefresh";
import { useLanguageSync } from "./hooks/useLanguageSync";
import { MapScene } from "./scene/MapScene";
import { DebugToggle } from "./ui/DebugToggle";
import { InfoButton } from "./ui/InfoButton";
import { InfoPanel } from "./ui/InfoPanel";
import { LanguageToggle } from "./ui/LanguageToggle";
import { ViewToggle } from "./ui/ViewToggle";

function App() {
  useBackgroundRefresh();
  useLanguageSync();

  return (
    <>
      <MapScene />
      <InfoButton />
      <LanguageToggle />
      <DebugToggle />
      <InfoPanel />
      <ViewToggle />
    </>
  );
}

export default App;
