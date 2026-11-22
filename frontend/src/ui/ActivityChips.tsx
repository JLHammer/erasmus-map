/*
 * ActivityChips: the activities of the expanded location, as a stack of chips
 * beside its pin.
 *
 * Only when there are several activities: with one, InfoBox opens it straight away.
 * Tapping a chip opens that activity's info box and highlights the chip. Closing
 * the info box leaves the chips open, and a tap on the map outside them collapses
 * the location (BackgroundTap).
 *
 * A cluster that can't be split (its places almost on top of each other) expands
 * all its locations at once: one stack, with the activities grouped under each
 * place's name, beside the middle of the places.
 *
 * It is an R3F component: an HtmlOverlay (drei's <Html>) inside the Canvas. Every
 * frame it projects the pin onto the screen and puts the stack beside it (see
 * besidePoint), so the chips follow the pin while the camera flies it to the
 * centre, while the user turns the globe and while the map unfolds.
 */

import styled, { css } from "styled-components";
import type { Camera } from "three";

import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { isUpcoming } from "../lib/dates";
import { centroid, latLngToScreen, toFrame } from "../lib/geo";
import { easedMorph } from "../lib/morph";
import { EXPANDED_SCALE, PIN_HEAD_HEIGHT_PX } from "../lib/pinMarker";
import { besidePoint } from "../lib/placement";
import type { Activity } from "../sanity/groq/activities";
import { HtmlOverlay } from "../scene/HtmlOverlay";
import type { MapLocation } from "../types/locations";
import type { ScreenSize } from "../types/screen";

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
  const activityCount = expanded.reduce((n, l) => n + l.activities.length, 0);
  if (activityCount < 2) return null;
  const grouped = expanded.length > 1;
  const anchor = centroid(expanded.map((l) => l.position));
  const { lat, lng } = anchor;

  const place = (box: ScreenSize, screen: ScreenSize, camera: Camera) => {
    const s = useMapStore.getState();
    const at = toFrame(lat, lng, s);
    const tip = latLngToScreen(at.lat, at.lng, easedMorph(s), camera, screen);
    // Centred on the (expanded) pin's head, which stands above its tip.
    const head = { x: tip.x, y: tip.y - PIN_HEAD_HEIGHT_PX * EXPANDED_SCALE };
    return besidePoint(head, box, screen);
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

  const title = grouped ? t.places(expanded.length) : expanded[0].location.name;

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
            : expanded[0].activities.map(chip)}
        </Chips>
      </Stack>
    </HtmlOverlay>
  );
}

const Stack = styled.nav`
  display: flex;
  flex-direction: column;
  width: min(${STACK_WIDTH_PX}px, calc(100vw - 32px));
  max-height: min(${STACK_MAX_HEIGHT_PX}px, calc(100dvh - 32px));
  overflow: hidden;
  border: 1px solid ${({ theme }) => theme.colors.glassBorder};
  border-radius: 10px;
  background-color: ${({ theme }) => theme.colors.panel};
  backdrop-filter: blur(16px);
  box-shadow: 0 16px 48px ${({ theme }) => theme.colors.shadow};
  user-select: none;
`;

const Header = styled.p`
  display: flex;
  flex-direction: column;
  padding: 12px 14px 10px;
  border-bottom: 1px solid ${({ theme }) => theme.colors.glassBorder};
  font-size: 15px;
  line-height: 1.3;

  span {
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 13px;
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
  padding: 6px 4px 0;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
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
  border-radius: 8px;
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
  font-size: 15px;
  font-weight: 600;
  line-height: 1.3;
`;

const ChipMeta = styled.span`
  display: flex;
  align-items: center;
  gap: 6px;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 13px;
  line-height: 1.3;
`;

const Upcoming = styled.span`
  padding: 0 6px;
  border-radius: 999px;
  background-color: ${({ theme }) => theme.colors.pin};
  color: ${({ theme }) => theme.colors.background};
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
`;
