/*
 * InfoBox: the details of one activity, in a panel on the right of the screen.
 *
 * It is an R3F component: an HtmlOverlay (drei's <Html>) inside the Canvas, which
 * docks it on the right, lined up with the info button (see placement.ts), and
 * fades it out as the activity's pin turns towards the horizon.
 *
 * Which activity it shows: the selected one (picked from the chips), or, when what's
 * expanded holds only one activity, that one straight away, as there's nothing to
 * choose between. (Several locations are expanded at once for a cluster that can't
 * be split, so the activity is looked up across all of them.) The close button goes back to the chips, or
 * collapses a location with one activity. A tap on the map outside the box closes
 * it too (BackgroundTap).
 */

import { useId, useMemo } from "react";
import { PortableText } from "@portabletext/react";
import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { formatDateRange, isUpcoming } from "../lib/dates";
import { activityDurationInWeeks } from "../lib/duration";
import { sidePanelPosition } from "../lib/placement";
import type { Activity } from "../sanity/groq/activities";
import { imageUrl } from "../sanity/image";
import { HtmlOverlay } from "../scene/HtmlOverlay";
import type { MapLocation } from "../types/locations";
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
import { PANEL_WIDTH_PX, PHOTO_HEIGHT_PX } from "./panelStyles";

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
  const { locale, t } = useLanguage();
  // Country names in the chosen language ("Tyskland" / "Germany").
  const countryNames = useMemo(() => new Intl.DisplayNames(locale, { type: "region" }), [locale]);
  const { title, description, startDate, stopDate, education, location } = activity;
  const images = activity.images ?? [];
  const weeks = activityDurationInWeeks(activity);
  const place = [location.city, countryNames.of(location.country)].filter(Boolean).join(", ");

  return (
    <Box aria-labelledby={titleId}>
      <CloseButton onClick={close} />

      <Scroller>
        {images.length > 0 && (
          <Photos>
            {images.map((image) => (
              <Photo key={image._key}>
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
          </Photos>
        )}

        <Content $clearCloseButton={images.length === 0}>
          {isUpcoming(startDate) && <Badge>{t.upcoming}</Badge>}
          {education?.name && <Eyebrow>{education.name}</Eyebrow>}
          <Title id={titleId}>{title}</Title>

          <Facts>
            <li>
              <strong>{location.name}</strong>
              {place && <> · {place}</>}
            </li>
            <li>
              {formatDateRange(startDate, stopDate, locale)}
              {weeks !== null && <> · {t.weeks(weeks)}</>}
            </li>
          </Facts>

          {description && (
            <RichText>
              <PortableText value={description} />
            </RichText>
          )}
        </Content>
      </Scroller>
    </Box>
  );
}

/** Fits between the screen's top and bottom margins, as it's centred vertically. */
const Box = styled(Panel)`
  max-height: min(640px, calc(100dvh - 32px));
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
