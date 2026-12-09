/*
 * AccessibilityPanel: the switches placed in it in lib/overlay/settings.ts (e.g. "Reduce
 * motion"), opened from its own button in the bottom-right corner and placed just above
 * it. It shares the right-hand side with the settings panel, the information panel and
 * the activity panel, so opening one closes the others.
 */

import { useId } from "react";
import { CirclePersonArmsSpread } from "lucide-react";
import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { panelTouchHandlers } from "../lib/overlay/panelTouch";
import { PANEL_BOTTOM_PX, PANEL_TOP_PX, SCREEN_MARGIN_PX } from "../lib/overlay/placement";
import { ACCESSIBILITY_KEYS } from "../lib/overlay/settings";
import { CloseButton, Content, Panel, Scroller, Title } from "./Panel";
import { SettingSwitch } from "./SettingSwitch";

/** For the accessibility button's aria-controls. */
export const ACCESSIBILITY_PANEL_ID = "accessibility-panel";

const close = () => useMapStore.getState().setAccessibilityOpen(false);

export function AccessibilityPanel() {
  const accessibilityOpen = useMapStore((s) => s.accessibilityOpen);
  const { t } = useLanguage();
  const titleId = useId();

  if (!accessibilityOpen) return null;

  return (
    <Frame as="aside" id={ACCESSIBILITY_PANEL_ID} aria-labelledby={titleId} {...panelTouchHandlers}>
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
    </Frame>
  );
}

/** Just above the button, like the credits panel on the other side. */
const Frame = styled(Panel)`
  position: fixed;
  right: ${SCREEN_MARGIN_PX}px;
  bottom: ${PANEL_BOTTOM_PX}px;
  /* Stays below the buttons along the top edge. */
  max-height: calc(100dvh - ${PANEL_TOP_PX + PANEL_BOTTOM_PX}px);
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
