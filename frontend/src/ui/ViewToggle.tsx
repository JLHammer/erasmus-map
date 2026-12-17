/*
 * ViewToggle: the 2D/3D toggle (Toggle.tsx), which switches the map between the
 * flat 2D map (a map icon) and the 3D globe (an earth icon).
 * It sits in the top-right corner, just left of the info button.
 */

import type { ReactNode } from "react";
import { Earth, MapIcon } from "lucide-react";
import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { BUTTON_GAP_PX, ROUND_BUTTON_SIZE_PX, SCREEN_MARGIN_PX } from "../lib/overlay/placement";
import { theme } from "../styles/theme";
import { Toggle } from "./Toggle";

/** The two sides' icons: the flat map on the left, the globe on the right. */
const VIEW_ICONS: [ReactNode, ReactNode] = [
  <MapIcon key="flat" size={theme.iconPx.viewToggle} />,
  <Earth key="globe" size={theme.iconPx.viewToggle} />,
];

/**
 * Switches the view, which counts as using the map itself even when the same touch
 * closed something, as the view changes under the visitor's finger. Back on the globe
 * the idle spin carries on straight away (scene/CameraRig.tsx).
 */
const switchView = () => {
  const s = useMapStore.getState();
  s.claimTouch({ onScene: true });
  s.toggleView();
};

export function ViewToggle() {
  const view = useMapStore((s) => s.view);
  const { t } = useLanguage();

  return (
    <Placed
      options={VIEW_ICONS}
      onRight={view === "globe"}
      label={view === "globe" ? t.switchToFlat : t.switchToGlobe}
      onToggle={switchView}
    />
  );
}

const Placed = styled(Toggle)`
  position: fixed;
  top: ${SCREEN_MARGIN_PX}px;
  right: ${SCREEN_MARGIN_PX + ROUND_BUTTON_SIZE_PX + BUTTON_GAP_PX}px;
`;
