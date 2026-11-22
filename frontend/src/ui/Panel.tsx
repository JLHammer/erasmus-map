/*
 * Panel: the pieces the info box and the information panel share, so the two
 * look the same: the frame, its close button, the scrolling part, a photo with
 * its credit, the text area and the styles for rich text.
 *
 * Sizes and the round button style are in panelStyles.ts.
 */

import { X } from "lucide-react";
import styled from "styled-components";

import { useLanguage } from "../hooks/useLanguage";
import { PANEL_WIDTH_PX, PHOTO_HEIGHT_PX, roundButton } from "./panelStyles";

/** The frame. The caller sets its max-height, which depends on where it sits. */
export const Panel = styled.article`
  position: relative;
  display: flex;
  flex-direction: column;
  width: min(${PANEL_WIDTH_PX}px, calc(100vw - 32px));
  overflow: hidden;
  border: 1px solid ${({ theme }) => theme.colors.glassBorder};
  border-radius: 10px;
  background-color: ${({ theme }) => theme.colors.panel};
  backdrop-filter: blur(16px);
  box-shadow: 0 16px 48px ${({ theme }) => theme.colors.shadow};
`;

export function CloseButton({ onClick }: { onClick: () => void }) {
  const { t } = useLanguage();
  return (
    <CloseButtonStyled type="button" aria-label={t.close} onClick={onClick}>
      <X size={20} strokeWidth={2.5} absoluteStrokeWidth aria-hidden="true" />
    </CloseButtonStyled>
  );
}

const CloseButtonStyled = styled.button`
  ${roundButton}
  position: absolute;
  top: 12px;
  /* Far enough in to stay clear of the Scroller's scrollbar along the right edge. */
  right: 24px;
  z-index: 1;
  background-color: ${({ theme }) => theme.colors.panel};
`;

/** The only part that scrolls, so the close button stays put. */
export const Scroller = styled.div`
  overflow-y: auto;
  overscroll-behavior: contain;
  touch-action: pan-y;
  scrollbar-width: thin;
  scrollbar-color: ${({ theme }) => theme.colors.glassBorder} transparent;
`;

/** One photo at the panel's full width. */
export const Photo = styled.figure`
  position: relative;
  flex: 0 0 100%;
  margin: 0;
  scroll-snap-align: start;

  img {
    width: 100%;
    height: auto;
    aspect-ratio: ${PANEL_WIDTH_PX} / ${PHOTO_HEIGHT_PX};
    object-fit: cover;
  }
`;

/** The photographer's name, in the photo's bottom-right corner. */
export const PhotoCredit = styled.figcaption`
  position: absolute;
  right: 0;
  bottom: 0;
  padding: 2px 8px;
  border-top-left-radius: 8px;
  background-color: ${({ theme }) => theme.colors.scrim};
  font-size: 12px;
`;

export const Content = styled.div<{ $clearCloseButton: boolean }>`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px 24px 24px;
  /* Without a photo the title starts at the top, so leave room for the close button. */
  padding-right: ${({ $clearCloseButton }) => ($clearCloseButton ? "80px" : "24px")};
`;

export const Title = styled.h2`
  font-size: 24px;
`;

/** Styles the elements PortableText renders: paragraphs, h3 headings and lists. */
export const RichText = styled.div`
  p + p,
  p + ul,
  p + ol,
  ul + p,
  ol + p {
    margin-top: 0.75em;
  }

  h3 {
    margin: 1em 0 0.25em;
    font-size: 18px;
  }

  ul,
  ol {
    padding-left: 1.25em;
  }

  ul {
    list-style: disc;
  }

  ol {
    list-style: decimal;
  }
`;
