/*
 * InfoPanel: the information about the Globalisation Office and Erasmus+, opened
 * from the info button in the top-right corner and placed just below it.
 * It shows the `information` document from Sanity: its photo and text.
 */

import { useId } from "react";
import { PortableText } from "@portabletext/react";
import styled from "styled-components";

import { useInformation } from "../hooks/queries/useInformation";
import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { panelTouchHandlers } from "../lib/overlay/panelTouch";
import { PANEL_TOP_PX, SCREEN_MARGIN_PX } from "../lib/overlay/placement";
import { CloseButton, Content, Panel, Photos, RichText, Scroller, Title } from "./Panel";

/** For the info button's aria-controls. */
export const INFO_PANEL_ID = "info-panel";

const close = () => useMapStore.getState().setInfoOpen(false);

export function InfoPanel() {
  const infoOpen = useMapStore((s) => s.infoOpen);
  const { data: information } = useInformation();
  const { t } = useLanguage();
  const titleId = useId();

  if (!infoOpen) return null;
  const image = information?.image;

  return (
    <Frame id={INFO_PANEL_ID} aria-labelledby={titleId} {...panelTouchHandlers}>
      <CloseButton onClick={close} />

      <Scroller>
        {image && <Photos images={[image]} />}

        <Content $clearCloseButton={!image}>
          <Title id={titleId}>{t.infoTitle}</Title>
          {information?.content && (
            <RichText>
              <PortableText value={information.content} />
            </RichText>
          )}
        </Content>
      </Scroller>
    </Frame>
  );
}

const Frame = styled(Panel)`
  position: fixed;
  top: ${PANEL_TOP_PX}px;
  right: ${SCREEN_MARGIN_PX}px;
  max-height: calc(100dvh - ${PANEL_TOP_PX + SCREEN_MARGIN_PX}px);
`;
