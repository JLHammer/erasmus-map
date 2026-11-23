/*
 * ViewToggle: the 2D/3D slider (Slider.tsx), which switches the map between the
 * flat 2D map and the 3D globe. The texts read the same in both languages; only its
 * label, which names the view it switches to, is translated.
 *
 * It only changes `view` in the store. CameraRig then unfolds the globe around the
 * user's spot, with the cut behind them, while the camera stays over that spot and
 * zooms out and back in (see viewSwitch.ts). Tapping again mid-switch runs the
 * morph back.
 *
 * It sits in the top-right corner, just left of the info button, and is as tall as it.
 */

import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import { BUTTON_GAP_PX, ROUND_BUTTON_SIZE_PX } from "./panelStyles";
import { Slider } from "./Slider";

export function ViewToggle() {
  const view = useMapStore((s) => s.view);
  const toggleView = useMapStore((s) => s.toggleView);
  const { t } = useLanguage();

  return (
    <Placed
      options={["2D", "3D"]}
      onRight={view === "globe"}
      label={view === "globe" ? t.switchToFlat : t.switchToGlobe}
      onToggle={toggleView}
    />
  );
}

const Placed = styled(Slider)`
  position: fixed;
  top: ${SCREEN_MARGIN_PX}px;
  right: ${SCREEN_MARGIN_PX + ROUND_BUTTON_SIZE_PX + BUTTON_GAP_PX}px;
`;
