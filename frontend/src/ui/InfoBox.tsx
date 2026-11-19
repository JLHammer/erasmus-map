/*
 * InfoBox: the details of one activity, in a panel on the right of the screen.
 *
 * It is an R3F component: an HtmlOverlay (drei's <Html>) inside the Canvas, which
 * docks it on the right, lined up with the view toggle (see placement.ts), and
 * fades it out as the activity's pin turns towards the horizon.
 *
 * Which activity it shows: the selected one (picked from the chips), or, when what's
 * expanded holds only one activity, that one straight away, as there's nothing to
 * choose between. (Several locations are expanded at once for a cluster that can't
 * be split, so the activity is looked up across all of them.) The close button goes back to the chips, or
 * collapses a location with one activity. A tap on the map outside the box closes
 * it too (BackgroundTap).
 */

import { useId } from "react";
import { PortableText } from "@portabletext/react";
import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { formatDateRange, isUpcoming } from "../lib/dates";
import { activityDurationInWeeks } from "../lib/duration";
import { sidePanelPosition } from "../lib/placement";
import type { Activity } from "../sanity/groq/activities";
import { imageUrl } from "../sanity/image";
import { DEFAULT_LANGUAGE, LOCALES } from "../sanity/languages";
import { HtmlOverlay } from "../scene/HtmlOverlay";
import type { MapLocation } from "../types/locations";

// The map shows Danish until the DA/EN toggle exists (as useMapLocations does).
const LOCALE = LOCALES[DEFAULT_LANGUAGE];
const countryNames = new Intl.DisplayNames(LOCALE, { type: "region" });

/** Photo size in CSS pixels. Fetched at twice that, for sharp images on a high-DPI screen. */
const PHOTO_WIDTH_PX = 400;
const PHOTO_HEIGHT_PX = 225;

interface InfoBoxProps {
  locations: readonly MapLocation<Activity>[];
}

export function InfoBox({ locations }: InfoBoxProps) {
  const expandedIds = useMapStore((s) => s.expandedLocationIds);
  const selectedActivityId = useMapStore((s) => s.selectedActivityId);

  const entries = locations
    .filter((l) => expandedIds.includes(l.id))
    .flatMap((location) => location.activities.map((activity) => ({ activity, location })));
  const entry = selectedActivityId
    ? entries.find((e) => e.activity._id === selectedActivityId)
    : entries.length === 1
      ? entries[0]
      : undefined;
  // Also closes by itself when a refresh drops the activity (its stop date passed).
  if (!entry) return null;
  const { activity, location } = entry;

  return (
    // Keyed by activity, so a different activity starts scrolled to the top.
    <HtmlOverlay key={activity._id} place={sidePanelPosition} fadeAt={location.position}>
      <ActivityDetails activity={activity} />
    </HtmlOverlay>
  );
}

/** Back to the chips when an activity was picked from them, otherwise collapse the location. */
function close() {
  const s = useMapStore.getState();
  if (s.selectedActivityId) s.selectActivity(null);
  else s.expandLocation(null);
}

/** The box itself: photos, title, facts and description. */
function ActivityDetails({ activity }: { activity: Activity }) {
  const titleId = useId();
  const { title, description, startDate, stopDate, education, location } = activity;
  const images = activity.images ?? [];
  const weeks = activityDurationInWeeks(activity);
  const place = [location.city, countryNames.of(location.country)].filter(Boolean).join(", ");

  return (
    <Box aria-labelledby={titleId}>
      <CloseButton type="button" aria-label="Close" onClick={close}>
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
          <path
            d="M5 5l10 10M15 5L5 15"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      </CloseButton>

      <Scroller>
        {images.length > 0 && (
          <Photos>
            {images.map((image) => (
              <Photo key={image._key}>
                <img
                  src={imageUrl(image)
                    .width(PHOTO_WIDTH_PX * 2)
                    .height(PHOTO_HEIGHT_PX * 2)
                    .fit("crop")
                    .url()}
                  // The photo's title doubles as its alt text (see REQUIREMENTS.md, Decisions).
                  alt={image.title ?? ""}
                  width={PHOTO_WIDTH_PX}
                  height={PHOTO_HEIGHT_PX}
                  draggable={false}
                />
                {image.author && <Credit>Photo: {image.author}</Credit>}
              </Photo>
            ))}
          </Photos>
        )}

        <Content $clearCloseButton={images.length === 0}>
          {isUpcoming(startDate) && <Badge>Upcoming</Badge>}
          {education?.name && <Eyebrow>{education.name}</Eyebrow>}
          <Title id={titleId}>{title}</Title>

          <Facts>
            <li>
              <strong>{location.name}</strong>
              {place && <> · {place}</>}
            </li>
            <li>
              {formatDateRange(startDate, stopDate, LOCALE)}
              {weeks !== null && (
                <>
                  {" "}
                  · {weeks} {weeks === 1 ? "week" : "weeks"}
                </>
              )}
            </li>
          </Facts>

          {description && (
            <Description>
              <PortableText value={description} />
            </Description>
          )}
        </Content>
      </Scroller>
    </Box>
  );
}

const Box = styled.article`
  position: relative;
  display: flex;
  flex-direction: column;
  width: min(${PHOTO_WIDTH_PX}px, calc(100vw - 32px));
  max-height: min(640px, calc(100dvh - 32px));
  overflow: hidden;
  border: 1px solid ${({ theme }) => theme.colors.glassBorder};
  border-radius: 10px;
  background-color: ${({ theme }) => theme.colors.panel};
  backdrop-filter: blur(16px);
  box-shadow: 0 16px 48px ${({ theme }) => theme.colors.shadow};
  font-size: 17px;
  user-select: none;
`;

const CloseButton = styled.button`
  position: absolute;
  top: 12px;
  /* Far enough in to stay clear of the Scroller's scrollbar along the right edge. */
  right: 24px;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 1px solid ${({ theme }) => theme.colors.glassBorder};
  border-radius: 50%;
  background-color: ${({ theme }) => theme.colors.panel};
  transition:
    background-color 0.15s ease-out,
    color 0.15s ease-out,
    transform 0.1s ease-out;

  /* Only on devices that really hover (a mouse), or a touch would leave it stuck lit. */
  @media (hover: hover) {
    &:hover {
      background-color: ${({ theme }) => theme.colors.text};
      color: ${({ theme }) => theme.colors.background};
    }
  }

  /* The touchscreen's version of hover: lights up and presses in under the finger. */
  &:active {
    background-color: ${({ theme }) => theme.colors.text};
    color: ${({ theme }) => theme.colors.background};
    transform: scale(0.92);
  }
`;

/** The only part that scrolls, so the close button stays put. */
const Scroller = styled.div`
  overflow-y: auto;
  overscroll-behavior: contain;
  touch-action: pan-y;
  scrollbar-width: thin;
  scrollbar-color: ${({ theme }) => theme.colors.glassBorder} transparent;
`;

/** One photo, or several side by side to swipe through. */
const Photos = styled.div`
  display: flex;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  overscroll-behavior-x: contain;
  touch-action: pan-x pan-y;
  scrollbar-width: none;
`;

const Photo = styled.figure`
  position: relative;
  flex: 0 0 100%;
  margin: 0;
  scroll-snap-align: start;

  img {
    width: 100%;
    height: auto;
    aspect-ratio: ${PHOTO_WIDTH_PX} / ${PHOTO_HEIGHT_PX};
    object-fit: cover;
  }
`;

const Credit = styled.figcaption`
  position: absolute;
  right: 0;
  bottom: 0;
  padding: 2px 8px;
  border-top-left-radius: 8px;
  background-color: ${({ theme }) => theme.colors.scrim};
  font-size: 12px;
`;

const Content = styled.div<{ $clearCloseButton: boolean }>`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px 24px 24px;
  /* Without a photo the title starts at the top, so leave room for the close button. */
  padding-right: ${({ $clearCloseButton }) => ($clearCloseButton ? "80px" : "24px")};
`;

const Badge = styled.span`
  align-self: flex-start;
  padding: 2px 10px;
  border-radius: 999px;
  background-color: ${({ theme }) => theme.colors.pin};
  color: ${({ theme }) => theme.colors.background};
  font-size: 13px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
`;

const Eyebrow = styled.p`
  margin-bottom: -8px;
  color: ${({ theme }) => theme.colors.pin};
  font-size: 14px;
  font-weight: 600;
`;

const Title = styled.h2`
  font-size: 24px;
`;

const Facts = styled.ul`
  display: flex;
  flex-direction: column;
  gap: 2px;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 15px;

  strong {
    color: ${({ theme }) => theme.colors.text};
    font-weight: 600;
  }
`;

/** Styles the elements PortableText renders: paragraphs, h3 headings and lists. */
const Description = styled.div`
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
