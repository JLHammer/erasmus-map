import { useBackgroundRefresh } from "./hooks/queries/useBackgroundRefresh";
import { useLanguageSync } from "./hooks/useLanguageSync";
import { MapScene } from "./scene/MapScene";
import { InfoButton } from "./ui/InfoButton";
import { InfoPanel } from "./ui/InfoPanel";
import { LanguageToggle } from "./ui/LanguageToggle";
import { NewsButton } from "./ui/NewsButton";
import { NewsPanel } from "./ui/NewsPanel";
import { SettingsButton } from "./ui/SettingsButton";
import { SettingsPanel } from "./ui/SettingsPanel";
import { ViewToggle } from "./ui/ViewToggle";

function App() {
  useBackgroundRefresh();
  useLanguageSync();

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
    </>
  );
}

export default App;
