/*
 * Panel: the pieces the activity panel and the information, news and settings panels
 * share, so they look the same: the frame, its close and back buttons, the scrolling part, a photo
 * with its credit, a row of photos to swipe through, the text area and the styles
 * for rich text.
 */

import { ChevronLeft, X } from "lucide-react";
import styled from "styled-components";

import { useLanguage } from "../hooks/useLanguage";
import { PANEL_WIDTH_PX, PHOTO_HEIGHT_PX } from "../lib/overlay/placement";
import { imageUrl } from "../sanity/image";
import { roundButton } from "../styles/roundButton";

/** The frame. The caller sets its max-height, which depends on where it sits. */
export const Panel = styled.article`
  position: relative;
  display: flex;
  flex-direction: column;
  width: min(${PANEL_WIDTH_PX}px, calc(100vw - 32px));
  overflow: hidden;
  border: 1px solid ${({ theme }) => theme.colors.glassBorder};
  border-radius: ${({ theme }) => theme.radiusPx.panel}px;
  background-color: ${({ theme }) => theme.colors.panel};
  backdrop-filter: blur(${({ theme }) => theme.blurPx.panel}px);
  box-shadow: 0 16px 48px ${({ theme }) => theme.colors.shadow};
`;

export function CloseButton({ onClick }: { onClick: () => void }) {
  const { t } = useLanguage();
  return (
    <CloseIconButton type="button" aria-label={t.close} onClick={onClick}>
      <X size={20} strokeWidth={2.5} absoluteStrokeWidth aria-hidden="true" />
    </CloseIconButton>
  );
}

const CloseIconButton = styled.button`
  ${roundButton}
  position: absolute;
  top: 12px;
  /* Far enough in to stay clear of the Scroller's scrollbar along the right edge. */
  right: 24px;
  z-index: 1;
  background-color: ${({ theme }) => theme.colors.panel};
`;

/**
 * Back to the panel's previous page (a news item to the list), mirroring the close button
 * in the top-left corner.
 */
export function BackButton({ onClick }: { onClick: () => void }) {
  const { t } = useLanguage();
  return (
    <BackIconButton type="button" aria-label={t.back} onClick={onClick}>
      <ChevronLeft size={22} strokeWidth={2.5} absoluteStrokeWidth aria-hidden="true" />
    </BackIconButton>
  );
}

const BackIconButton = styled.button`
  ${roundButton}
  position: absolute;
  top: 12px;
  left: 24px;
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
const Photo = styled.figure`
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

/** A photo from Sanity, with its title (also its alt text) and photographer. */
type PanelImage = Parameters<typeof imageUrl>[0] & {
  /** Sanity's key in an array of images; a single image has none. */
  _key?: string;
  title: string | null;
  author: string | null;
};

/** The photos at the panel's full width: one, or several side by side to swipe through. */
export function Photos({ images }: { images: readonly PanelImage[] }) {
  const { t } = useLanguage();
  return (
    <PhotoRow>
      {images.map((image, index) => (
        <Photo key={image._key ?? index}>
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
      ))}
    </PhotoRow>
  );
}

const PhotoRow = styled.div`
  display: flex;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  overscroll-behavior-x: contain;
  touch-action: pan-x pan-y;
  scrollbar-width: none;

  /* Snapping would slide the photo on after the finger lifts. */
  html[data-reduce-motion] & {
    scroll-snap-type: none;
  }
`;

/** The photographer's name, in the photo's bottom-right corner. */
const PhotoCredit = styled.figcaption`
  position: absolute;
  right: 0;
  bottom: 0;
  padding: 2px 8px;
  border-top-left-radius: ${({ theme }) => theme.radiusPx.card}px;
  background-color: ${({ theme }) => theme.colors.scrim};
  font-size: ${({ theme }) => theme.fontSizePx.caption}px;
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
  font-size: ${({ theme }) => theme.fontSizePx.title}px;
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
    font-size: ${({ theme }) => theme.fontSizePx.heading}px;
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
