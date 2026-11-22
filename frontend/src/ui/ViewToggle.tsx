/*
 * ViewToggle: switches the map between the 3D globe and the flat 2D map.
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

export function ViewToggle() {
  const view = useMapStore((s) => s.view);
  const toggleView = useMapStore((s) => s.toggleView);
  const { t } = useLanguage();

  return (
    <Button type="button" onClick={toggleView}>
      {view === "globe" ? t.switchToFlat : t.switchToGlobe}
    </Button>
  );
}

const Button = styled.button`
  position: fixed;
  top: ${SCREEN_MARGIN_PX}px;
  right: ${SCREEN_MARGIN_PX + ROUND_BUTTON_SIZE_PX + BUTTON_GAP_PX}px;
  padding: 12px 20px;
  border: 1px solid ${({ theme }) => theme.colors.glassBorder};
  border-radius: 999px;
  background-color: ${({ theme }) => theme.colors.glass};
  backdrop-filter: blur(8px);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.2;
`;
