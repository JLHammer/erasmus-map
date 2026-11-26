/*
 * AccessibilityPanel: the switches placed in it in lib/settings.ts (e.g. "Reduce
 * motion"), opened from its own button in the bottom-right corner and docked just above
 * it. It shares the right-hand side with the settings panel, the information panel and
 * the info box, so opening one closes the others.
 */

import { useId, type PointerEvent } from "react";
import { CirclePersonArmsSpread } from "lucide-react";
import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import { ACCESSIBILITY_KEYS } from "../lib/settings";
import { CloseButton, Content, Panel, Scroller, Title } from "./Panel";
import { DOCKED_PANEL_BOTTOM_PX, DOCKED_PANEL_TOP_PX } from "./panelStyles";
import { SettingSwitch } from "./SettingSwitch";

/** For the accessibility button's aria-controls. */
export const ACCESSIBILITY_PANEL_ID = "accessibility-panel";

const close = () => useMapStore.getState().setAccessibilityOpen(false);
const handlePointerDown = (event: PointerEvent) =>
  useMapStore.getState().touchStart(event.timeStamp);
const handlePointerUp = (event: PointerEvent) => useMapStore.getState().touchEnd(event.timeStamp);

export function AccessibilityPanel() {
  const accessibilityOpen = useMapStore((s) => s.accessibilityOpen);
  const { t } = useLanguage();
  const titleId = useId();

  if (!accessibilityOpen) return null;

  return (
    <Box
      as="aside"
      id={ACCESSIBILITY_PANEL_ID}
      aria-labelledby={titleId}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <CloseButton onClick={close} />
      <Scroller>
        <Content $clearCloseButton>
          <IconTitle id={titleId}>
            <CirclePersonArmsSpread size={24} aria-hidden="true" />
            {t.settingGroups.accessibility}
          </IconTitle>
          <Switches>
            {ACCESSIBILITY_KEYS.map((key) => (
              <SettingSwitch key={key} settingKey={key} />
            ))}
          </Switches>
        </Content>
      </Scroller>
    </Box>
  );
}

/** Docked above the button, like the credits panel on the other side. */
const Box = styled(Panel)`
  position: fixed;
  right: ${SCREEN_MARGIN_PX}px;
  bottom: ${DOCKED_PANEL_BOTTOM_PX}px;
  /* Stays below the buttons along the top edge. */
  max-height: calc(100dvh - ${DOCKED_PANEL_TOP_PX + DOCKED_PANEL_BOTTOM_PX}px);
`;

const IconTitle = styled(Title)`
  display: flex;
  align-items: center;
  gap: 10px;
`;

const Switches = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-top: 12px;
  border-top: 1px solid ${({ theme }) => theme.colors.glassBorder};
`;
