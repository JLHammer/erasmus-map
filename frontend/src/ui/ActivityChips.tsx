/*
 * ActivityChips: the activities of the expanded location, as a stack of chips
 * beside its pin.
 */

import styled, { css } from "styled-components";
import type { Camera } from "three";

import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { isUpcoming } from "../lib/content/dates";
import { centroid, latLngToScreen, toFrame } from "../lib/map/geo";
import { easedMorph } from "../lib/map/morph";
import { EXPANDED_SCALE, PIN_HEAD_HEIGHT_PX } from "../lib/markers/pinMarker";
import { besidePoint } from "../lib/overlay/placement";
import type { Activity } from "../sanity/groq/activities";
import { HtmlOverlay } from "../scene/HtmlOverlay";
import { upperCaseHeading } from "../styles/upperCaseHeading";
import type { MapLocation } from "../types/locations";
import type { ScreenSize } from "../types/screen";
import { Panel } from "./Panel";

const STACK_WIDTH_PX = 280;
/** About six chips fit. More than that scroll. */
const STACK_MAX_HEIGHT_PX = 440;

interface ActivityChipsProps {
  locations: readonly MapLocation<Activity>[];
}

export function ActivityChips({ locations }: ActivityChipsProps) {
  const expandedIds = useMapStore((s) => s.expandedLocationIds);
  const selectedActivityId = useMapStore((s) => s.selectedActivityId);
  const { t } = useLanguage();

  const expanded = locations.filter((l) => expandedIds.includes(l.id));
  const [first, ...rest] = expanded;
  const activityCount = expanded.reduce((n, l) => n + l.activities.length, 0);
  if (!first || activityCount < 2) return null;
  const grouped = expanded.length > 1;
  const anchor = centroid([first.position, ...rest.map((l) => l.position)]);
  const { lat, lng } = anchor;

  const place = (size: ScreenSize, screen: ScreenSize, camera: Camera) => {
    const s = useMapStore.getState();
    const at = toFrame(lat, lng, s);
    const tip = latLngToScreen(at.lat, at.lng, easedMorph(s), camera, screen);
    // Centred on the (expanded) pin's head, which stands above its tip.
    const head = { x: tip.x, y: tip.y - PIN_HEAD_HEIGHT_PX * EXPANDED_SCALE };
    return besidePoint(head, size, screen);
  };

  const chip = (activity: Activity) => (
    <li key={activity._id}>
      <Chip
        type="button"
        aria-pressed={activity._id === selectedActivityId}
        $selected={activity._id === selectedActivityId}
        onClick={() => useMapStore.getState().selectActivity(activity._id)}
      >
        <ChipTitle>{activity.title}</ChipTitle>
        <ChipMeta>
          {isUpcoming(activity.startDate) && <Upcoming>{t.upcoming}</Upcoming>}
          {activity.education?.name}
        </ChipMeta>
      </Chip>
    </li>
  );

  const title = grouped ? t.places(expanded.length) : first.location.name;

  return (
    // Keyed by what's expanded, so another stack starts scrolled to the top.
    <HtmlOverlay key={expandedIds.join(",")} place={place} fadeAt={anchor}>
      <Stack aria-label={title}>
        <Header>
          <strong>{title}</strong>
          <span>{t.activities(activityCount)}</span>
        </Header>
        <Chips>
          {grouped
            ? expanded.map((location) => (
                <li key={location.id}>
                  <Group aria-label={location.location.name}>
                    <GroupName>{location.location.name}</GroupName>
                    {location.activities.map(chip)}
                  </Group>
                </li>
              ))
            : first.activities.map(chip)}
        </Chips>
      </Stack>
    </HtmlOverlay>
  );
}

/** A panel, as a list of links to the activities (nav), sized to fit beside the pin. */
const Stack = styled(Panel).attrs({ as: "nav" })`
  width: min(${STACK_WIDTH_PX}px, calc(100vw - 32px));
  max-height: min(${STACK_MAX_HEIGHT_PX}px, calc(100dvh - 32px));
`;

const Header = styled.p`
  display: flex;
  flex-direction: column;
  padding: 12px 14px 10px;
  border-bottom: 1px solid ${({ theme }) => theme.colors.glassBorder};
  font-size: ${({ theme }) => theme.fontSizePx.body}px;
  line-height: ${({ theme }) => theme.lineHeight.snug};

  span {
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: ${({ theme }) => theme.fontSizePx.small}px;
  }
`;

/** The only part that scrolls, so the header stays put. */
const Chips = styled.ul`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  overflow-y: auto;
  overscroll-behavior: contain;
  touch-action: pan-y;
  scrollbar-width: thin;
  scrollbar-color: ${({ theme }) => theme.colors.glassBorder} transparent;
`;

/** One place's activities, inside the stack of a cluster that couldn't be split. */
const Group = styled.ul`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const GroupName = styled.li`
  ${upperCaseHeading}
  padding: 6px 4px 0;
  font-size: ${({ theme }) => theme.fontSizePx.caption}px;
  /* Bold rather than semibold: at this size over the chips it needs the weight. */
  font-weight: ${({ theme }) => theme.fontWeight.bold};
`;

const selected = css`
  border-color: ${({ theme }) => theme.colors.pinExpanded};
  background-color: ${({ theme }) => theme.colors.glass};
  box-shadow: inset 4px 0 0 ${({ theme }) => theme.colors.pinExpanded};
`;

const Chip = styled.button<{ $selected: boolean }>`
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  min-height: 48px;
  padding: 8px 12px 8px 16px;
  border: 1px solid ${({ theme }) => theme.colors.glassBorder};
  border-radius: ${({ theme }) => theme.radiusPx.card}px;
  text-align: left;
  transition:
    background-color 0.15s ease-out,
    border-color 0.15s ease-out,
    transform 0.1s ease-out;

  /* Only on devices that really hover (a mouse), or a touch would leave it stuck lit. */
  @media (hover: hover) {
    &:hover {
      background-color: ${({ theme }) => theme.colors.glass};
    }
  }

  &:active {
    background-color: ${({ theme }) => theme.colors.glass};
    transform: scale(0.98);
  }

  ${({ $selected }) => $selected && selected}
`;

const ChipTitle = styled.span`
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: ${({ theme }) => theme.fontSizePx.body}px;
  font-weight: ${({ theme }) => theme.fontWeight.semibold};
  line-height: ${({ theme }) => theme.lineHeight.snug};
`;

const ChipMeta = styled.span`
  display: flex;
  align-items: center;
  gap: 6px;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSizePx.small}px;
  line-height: ${({ theme }) => theme.lineHeight.snug};
`;

const Upcoming = styled.span`
  padding: 0 6px;
  border-radius: ${({ theme }) => theme.radiusPx.pill}px;
  background-color: ${({ theme }) => theme.colors.pin};
  color: ${({ theme }) => theme.colors.background};
  font-size: ${({ theme }) => theme.fontSizePx.badge}px;
  font-weight: ${({ theme }) => theme.fontWeight.bold};
  text-transform: uppercase;
  letter-spacing: ${({ theme }) => theme.upperCaseLetterSpacing};
`;
