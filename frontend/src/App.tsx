import { useBackgroundRefresh } from "./hooks/queries/useBackgroundRefresh";
import { useLanguageSync } from "./hooks/useLanguageSync";
import { MapScene } from "./scene/MapScene";
import { LanguageToggle } from "./ui/LanguageToggle";
import { ViewToggle } from "./ui/ViewToggle";

function App() {
  useBackgroundRefresh();
  useLanguageSync();

  return (
    <>
      <MapScene />
      <LanguageToggle />
      <ViewToggle />
    </>
  );
}

export default App;
