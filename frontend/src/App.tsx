import { useBackgroundRefresh } from "./hooks/queries/useBackgroundRefresh";
import { MapScene } from "./scene/MapScene";
import { ViewToggle } from "./ui/ViewToggle";

function App() {
  useBackgroundRefresh();

  return (
    <>
      <MapScene />
      <ViewToggle />
      {/* <InfoBox/> */}
    </>
  );
}

export default App;
