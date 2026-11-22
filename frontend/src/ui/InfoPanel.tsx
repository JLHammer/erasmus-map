/*
 * InfoPanel: the information about the Globalisation Office and Erasmus+, opened
 * from the info button in the top-right corner and docked just below it.
 *
 * It shows the `information` document from Sanity (its photo and text) and, last,
 * the credit for who made the site. When the Office has switched the text off, or
 * it hasn't loaded, only the credit shows, so it can always be reached.
 *
 * Unlike the info box it is plain DOM next to the Canvas, not an HtmlOverlay: it
 * doesn't belong to a place on the map. So taps on it never reach the map, but
 * touches are counted here, so background refetches wait while someone reads or
 * scrolls. Only one panel shows at a time (see infoOpen in mapStore.ts).
 *
 * It stays mounted while closed, so the query keeps refreshing and opens instantly.
 */

import { useId, type PointerEvent } from "react";
import { PortableText } from "@portabletext/react";
import styled from "styled-components";

import { useInformation } from "../hooks/queries/useInformation";
import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import { imageUrl } from "../sanity/image";
import {
  CloseButton,
  Content,
  Panel,
  Photo,
  PhotoCredit,
  RichText,
  Scroller,
  Title,
} from "./Panel";
import { PANEL_WIDTH_PX, PHOTO_HEIGHT_PX, ROUND_BUTTON_SIZE_PX } from "./panelStyles";

/** For the info button's aria-controls. */
export const INFO_PANEL_ID = "info-panel";

/** Space between the info button and the panel below it. */
const BUTTON_GAP_PX = 12;
const PANEL_TOP_PX = SCREEN_MARGIN_PX + ROUND_BUTTON_SIZE_PX + BUTTON_GAP_PX;

const close = () => useMapStore.getState().setInfoOpen(false);
const handlePointerDown = (event: PointerEvent) =>
  useMapStore.getState().touchStart(event.timeStamp);
const handlePointerUp = (event: PointerEvent) => useMapStore.getState().touchEnd(event.timeStamp);

export function InfoPanel() {
  const infoOpen = useMapStore((s) => s.infoOpen);
  const { data: information } = useInformation();
  const { t } = useLanguage();
  const titleId = useId();

  if (!infoOpen) return null;
  const image = information?.image;

  return (
    <Box
      id={INFO_PANEL_ID}
      aria-labelledby={titleId}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <CloseButton onClick={close} />

      <Scroller>
        {image && (
          <Photo>
            <img
              src={imageUrl(image)
                .width(PANEL_WIDTH_PX * 2)
                .height(PHOTO_HEIGHT_PX * 2)
                .fit("crop")
                .url()}
              // The photo's title doubles as its alt text (see REQUIREMENTS.md, Decisions).
              alt={image.title ?? ""}
              width={PANEL_WIDTH_PX}
              height={PHOTO_HEIGHT_PX}
              draggable={false}
            />
            {image.author && <PhotoCredit>{t.photoCredit(image.author)}</PhotoCredit>}
          </Photo>
        )}

        <Content $clearCloseButton={!image}>
          <Title id={titleId}>{t.infoTitle}</Title>
          {information?.content && (
            <RichText>
              <PortableText value={information.content} />
            </RichText>
          )}
          <Credit>{t.credit}</Credit>
        </Content>
      </Scroller>
    </Box>
  );
}

const Box = styled(Panel)`
  position: fixed;
  top: ${PANEL_TOP_PX}px;
  right: ${SCREEN_MARGIN_PX}px;
  max-height: calc(100dvh - ${PANEL_TOP_PX + SCREEN_MARGIN_PX}px);
`;

/** Set apart from the Office's text above it, as it isn't part of it. */
const Credit = styled.p`
  margin-top: 8px;
  padding-top: 12px;
  border-top: 1px solid ${({ theme }) => theme.colors.glassBorder};
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 13px;
`;
