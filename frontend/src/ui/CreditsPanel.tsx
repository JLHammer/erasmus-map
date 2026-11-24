/*
 * CreditsPanel: who made the site, and where the map's textures, map data, stars,
 * icons and software come from, with their licences. Opened from the © in the
 * bottom-left corner and docked just above it.
 *
 * The text is in i18n/strings.ts (developerCredit and creditItems), in Danish and
 * English, and follows the Credits table in the root README. It's plain text, with
 * no links: on the touchscreen a link would lead away from the map.
 *
 * Like the other panels it is plain DOM next to the Canvas and counts touches, so
 * background refetches wait while it's read. It shares the left-hand side with the
 * news panel, so opening one closes the other (see creditsOpen in mapStore.ts).
 */

import { useId, type PointerEvent } from "react";
import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import { CloseButton, Content, Panel, Scroller, Title } from "./Panel";
import { DOCKED_PANEL_BOTTOM_PX, DOCKED_PANEL_TOP_PX } from "./panelStyles";

/** For the credits button's aria-controls. */
export const CREDITS_PANEL_ID = "credits-panel";

const close = () => useMapStore.getState().setCreditsOpen(false);
const handlePointerDown = (event: PointerEvent) =>
  useMapStore.getState().touchStart(event.timeStamp);
const handlePointerUp = (event: PointerEvent) => useMapStore.getState().touchEnd(event.timeStamp);

export function CreditsPanel() {
  const creditsOpen = useMapStore((s) => s.creditsOpen);
  const { t } = useLanguage();
  const titleId = useId();

  if (!creditsOpen) return null;

  return (
    <Box
      as="aside"
      id={CREDITS_PANEL_ID}
      aria-labelledby={titleId}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <CloseButton onClick={close} />
      <Scroller>
        <Content $clearCloseButton>
          <Title id={titleId}>{t.credits}</Title>
          <p>{t.developerCredit}</p>
          <List>
            {t.creditItems.map((item) => (
              <Item key={item.title}>
                <dt>{item.title}</dt>
                <dd>{item.text}</dd>
              </Item>
            ))}
          </List>
        </Content>
      </Scroller>
    </Box>
  );
}

/** Docked above the button, like the settings panel on the other side. */
const Box = styled(Panel)`
  position: fixed;
  left: ${SCREEN_MARGIN_PX}px;
  bottom: ${DOCKED_PANEL_BOTTOM_PX}px;
  /* Stays below the buttons along the top edge. */
  max-height: calc(100dvh - ${DOCKED_PANEL_TOP_PX + DOCKED_PANEL_BOTTOM_PX}px);
`;

const List = styled.dl`
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding-top: 12px;
  border-top: 1px solid ${({ theme }) => theme.colors.glassBorder};
`;

const Item = styled.div`
  dt {
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  dd {
    margin: 2px 0 0;
    font-size: 15px;
  }
`;
