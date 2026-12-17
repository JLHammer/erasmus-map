/*
 * MapStatus: one line over the map that says why it has no pins: the activities
 * couldn't be loaded ("Trying again…"), or there are none right now. When to show
 * which is in lib/overlay/contentStatus.ts. It goes away by itself once activities load.
 *
 * It sits centred over the globe just below the corner buttons (PANEL_TOP_PX), so it
 * never runs into them, whatever the screen's width and with the news drawer open. It
 * only tells: touches go through to the map, and it doesn't move, so it's the same
 * with "Reduce motion" on.
 *
 * The status element is always there and only its text changes, so screen readers
 * announce it (a live region that appears together with its text often isn't).
 */

import { CloudOff, MapPinOff } from "lucide-react";
import styled from "styled-components";

import { useMapLocations } from "../hooks/queries/useActivities";
import { useLanguage } from "../hooks/useLanguage";
import { contentStatus } from "../lib/overlay/contentStatus";
import { MAP_CENTER_LEFT } from "../lib/overlay/newsDrawer";
import { KEEP_CLEAR_ATTRIBUTE, PANEL_TOP_PX, SCREEN_MARGIN_PX } from "../lib/overlay/placement";
import { darkGlass } from "../styles/darkGlass";
import { theme } from "../styles/theme";

const ICONS = {
  error: <CloudOff size={theme.iconPx.status} aria-hidden="true" />,
  empty: <MapPinOff size={theme.iconPx.status} aria-hidden="true" />,
};

export function MapStatus() {
  const { t } = useLanguage();
  const status = contentStatus(useMapLocations());

  return (
    <Placed role="status">
      {status && (
        <Pill {...{ [KEEP_CLEAR_ATTRIBUTE]: "" }}>
          {ICONS[status]}
          {t.contentStatus[status]}
        </Pill>
      )}
    </Placed>
  );
}

const Placed = styled.div`
  position: fixed;
  top: ${PANEL_TOP_PX}px;
  /* Over the globe's middle, sliding along with it as the news drawer opens. */
  left: ${MAP_CENTER_LEFT};
  transform: translateX(-50%);
  max-width: calc(100vw - ${2 * SCREEN_MARGIN_PX}px);
  pointer-events: none;
`;

/** Dark glass like the zoom pill: it must read over bright clouds and ice too. */
const Pill = styled.p`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 18px;
  border: 1px solid ${({ theme }) => theme.colors.controlBorder};
  border-radius: ${({ theme }) => theme.radiusPx.pill}px;
  ${darkGlass}
  font-size: ${({ theme }) => theme.fontSizePx.body}px;
  line-height: ${({ theme }) => theme.lineHeight.snug};

  svg {
    flex-shrink: 0;
  }
`;
