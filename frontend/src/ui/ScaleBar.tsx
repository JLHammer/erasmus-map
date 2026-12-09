/*
 * ScaleBar: an atlas-style ruler, while its switch in the left dock is on (`scaleBar` in
 * lib/overlay/settings.ts). Its blocks are filled and hollow by turns, labelled at 0, the middle
 * and the end, and it shows the longest round length in km that fits (lib/map/mapScale.ts).
 * It's a km ruler only, without a 1:X ratio: see lib/map/mapScale.ts for why.
 *
 * Lying flat, its grip comes first, then the ruler with "km" after its end, and after a
 * divider its flip and reset buttons at the end, where the zoom pill keeps its buttons
 * too. Standing upright, the grip is on top, the ruler runs up from 0 to "km" above its
 * end, and the two buttons sit side by side at the bottom, under a divider. The numbers
 * beside the ruler stay bare. Either way the bar is as long as its
 * ruler, and grows from where it's held: to the right lying flat, so its buttons move
 * along with the ruler's end, and upwards upright, so its buttons stay put.
 *
 * It starts lying flat just right of the © button. Its flip button stands it upright in
 * its own corner, above the © button, and back. Dragged away from its corner, it can be
 * anywhere on the screen (inside the margins), and the flip turns it about the flip
 * button, which stays under the finger. Its reset button puts it back in the corner for
 * the way it lies, and is dimmed there. The idle reset, switching it off and a reload
 * lay it flat in its first corner (lib/overlay/scaleBarPlace.ts).
 *
 * On the flat map, lying flat, it measures east–west at the latitude it lies on, so it
 * shortens in km dragged north; upright it measures north–south, the same everywhere.
 * On the globe it measures at the screen centre.
 *
 * A touch on it stays on it, as on a button: it doesn't drag the map or stop the idle
 * spin, which only a touch on the map itself does (hooks/useTouchTracking.ts). The mouse
 * wheel over it still zooms the map (lib/camera/wheelZoom.ts). It fades in and out with the
 * layers' fade times (lib/map/fade.ts) and glides back to its corner; with "Reduce motion"
 * on, GlobalStyle cuts both. It's drawn under every other control and panel (App.tsx),
 * as part of the map.
 */

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { ArrowLeftRight, ArrowUpDown, GripHorizontal, GripVertical, RotateCcw } from "lucide-react";
import styled, { css } from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { useMapScale } from "../hooks/store/useMapScale";
import { useLanguage } from "../hooks/useLanguage";
import { zoomByWheel } from "../lib/camera/wheelZoom";
import { FADE_IN_SECONDS, FADE_OUT_SECONDS } from "../lib/map/fade";
import { scaleBarLength } from "../lib/map/mapScale";
import { besideNewsDrawer, NEWS_DRAWER_SECONDS } from "../lib/overlay/newsDrawer";
import {
  KEEP_CLEAR_ATTRIBUTE,
  ROUND_BUTTON_SIZE_PX,
  SCALE_BAR_LEFT_PX,
  SCALE_BAR_UPRIGHT_BOTTOM_PX,
  SCALE_BAR_WIDE_SCREEN_PX,
  SCREEN_MARGIN_PX,
} from "../lib/overlay/placement";
import {
  clampScaleBarOffset,
  isScaleBarInCorner,
  scaleBarScreenY,
} from "../lib/overlay/scaleBarPlace";
import { darkGlass } from "../styles/darkGlass";
import { focusRing } from "../styles/focusRing";
import { theme } from "../styles/theme";
import type { Vec2 } from "../types/map";

/** The ruler's blocks, filled and hollow by turns. Labels sit at 0, the middle and the end. */
const BLOCKS = 4;

/** Kilometre is SI, and written the same in Danish and English. */
const UNIT = "km";

/** How long it glides back to its corner. */
const GLIDE_HOME_SECONDS = 0.2;

/** A drag under way: the pointer dragging it, where that went down, and the bar's offset then. */
interface Drag {
  pointerId: number;
  start: Vec2;
  from: Vec2;
}

/** The corner's distance from the screen's left edge, or the news drawer's. */
const cornerLeft = (vertical: boolean) => (vertical ? SCREEN_MARGIN_PX : SCALE_BAR_LEFT_PX);

/** The middle of an element on screen. */
function middleOf(element: Element | null): Vec2 | null {
  if (!element) return null;
  const box = element.getBoundingClientRect();
  return { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
}

/**
 * Moves the bar to `wanted`, or keeps it where it is, inside the screen margins, from
 * where it is on screen now. In its corner it stays put unless it's being moved.
 */
function keepOnScreen(element: HTMLElement | null, wanted?: Vec2) {
  const s = useMapStore.getState();
  const { offset: current, vertical } = s.scaleBar;
  if (!element || (!wanted && isScaleBarInCorner(s.scaleBar))) return;
  const next = clampScaleBarOffset(
    wanted ?? current,
    element.getBoundingClientRect(),
    current,
    { width: window.innerWidth, height: window.innerHeight },
    // The drawer's push is in the bar's box already, so only the corner's own distance.
    cornerLeft(vertical),
  );
  if (next.x !== current.x || next.y !== current.y) s.moveScaleBar(next);
}

const isWideScreen = () => window.innerWidth >= SCALE_BAR_WIDE_SCREEN_PX;

export function ScaleBar() {
  const on = useSettingsStore((s) => s.scaleBar);
  const place = useMapStore((s) => s.scaleBar);
  const newsOpen = useMapStore((s) => s.newsOpen);
  const { vertical, offset } = place;
  const kmPerPx = useMapScale(vertical, scaleBarScreenY(offset, window.innerHeight));
  const { t, locale } = useLanguage();
  const ref = useRef<HTMLDivElement>(null);
  const flipRef = useRef<HTMLButtonElement>(null);
  const drag = useRef<Drag | null>(null);
  // Where the flip button was before a flip away from the corner: the bar turns about it.
  const pivot = useRef<Vec2 | null>(null);
  const [dragging, setDragging] = useState(false);
  const [wide, setWide] = useState(isWideScreen);
  const inCorner = isScaleBarInCorner(place);

  // It glides back to its corner. In a flip between the corners its offset stays 0, so
  // nothing glides: it changes corner at once.
  const glide = !dragging && inCorner;

  const maxLength = wide ? theme.scaleBarPx.maxLength : theme.scaleBarPx.maxLengthNarrow;
  const { km, widthPx } = scaleBarLength(kmPerPx, maxLength);
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format;
  // In whole pixels, so the gaps around it come out the same either way it lies. Half a
  // pixel either way is nothing on the scale.
  const lengthPx = Math.round(widthPx);
  const length = vertical ? { height: lengthPx } : { width: lengthPx };
  // Upright, the labels sit one above the other. A short ruler may have no room for
  // three of them, so the middle one is left out until it has.
  const fontPx = wide ? theme.fontSizePx.body : theme.fontSizePx.small;
  const endLabel = format(km);
  const middleLabel = format(km / 2);
  // Lying flat, the labels sit side by side, so the middle one is left out when it would
  // run into either end's.
  const middleShown = vertical
    ? widthPx / 2 >= fontPx * theme.lineHeight.snug + LABEL_GAP_PX
    : widthPx / 2 >=
      (textWidthPx(middleLabel, fontPx) + textWidthPx(endLabel, fontPx)) / 2 + 2 * LABEL_GAP_PX;
  // Lying flat, room after "km" for whatever of the end label reaches past it (the label
  // is centred on the ruler's end, under "km"), then the space before the divider. From
  // the two's real widths, measured once they're drawn.
  const unitRef = useRef<HTMLSpanElement>(null);
  const endLabelRef = useRef<HTMLSpanElement>(null);
  const [endRoomPx, setEndRoomPx] = useState(CONTENT_GAP_PX);
  useLayoutEffect(() => {
    const unit = unitRef.current;
    const label = endLabelRef.current;
    if (vertical || !unit || !label) return;
    const pastUnit = label.offsetWidth / 2 - (UNIT_GAP_PX + unit.offsetWidth);
    // The last letter's own sliver of space counts towards the gap.
    setEndRoomPx(Math.max(0, Math.ceil(pastUnit)) + CONTENT_GAP_PX - LETTER_SPACE_PX);
  }, [vertical, endLabel, wide]);

  // After a flip away from the corner, the flip button goes back under the finger.
  // Otherwise it's as long as its ruler, and growing as that lengthens may push it past
  // the screen's right edge or top. One effect for both, as a flip also changes
  // the length: the second must measure after the first has moved the bar.
  useLayoutEffect(() => {
    const before = pivot.current;
    pivot.current = null;
    const after = middleOf(flipRef.current);
    if (before && after) {
      const { offset } = useMapStore.getState().scaleBar;
      keepOnScreen(ref.current, {
        x: offset.x + before.x - after.x,
        y: offset.y + before.y - after.y,
      });
    } else {
      keepOnScreen(ref.current);
    }
  }, [vertical, widthPx]);

  // A new screen size, and the news drawer once it has slid in or out, may push it past
  // the screen's edge.
  useEffect(() => {
    const handleResize = () => {
      setWide(isWideScreen());
      keepOnScreen(ref.current);
    };
    window.addEventListener("resize", handleResize);
    const timer = setTimeout(handleResize, NEWS_DRAWER_SECONDS * 1000 + 50);
    return () => {
      window.removeEventListener("resize", handleResize);
      clearTimeout(timer);
    };
  }, [newsOpen]);

  // It lies on the map, so the mouse wheel over it zooms the map, as beside it. Not
  // passive, so a trackpad pinch over it doesn't zoom the page instead.
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    element.addEventListener("wheel", zoomByWheel, { passive: false });
    return () => element.removeEventListener("wheel", zoomByWheel);
  }, []);

  // Switched off, it lies flat in its first corner again once it has faded out.
  useEffect(() => {
    if (on) return;
    const timer = setTimeout(
      () => useMapStore.getState().resetScaleBar(true),
      FADE_OUT_SECONDS * 1000,
    );
    return () => clearTimeout(timer);
  }, [on]);

  const handlePointerDown = useCallback((event: PointerEvent<HTMLDivElement>) => {
    // Its buttons are tapped, not dragged.
    if (!event.isPrimary || (event.target as Element).closest("button")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointerId: event.pointerId,
      start: { x: event.clientX, y: event.clientY },
      from: useMapStore.getState().scaleBar.offset,
    };
    setDragging(true);
  }, []);

  const handlePointerMove = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || event.pointerId !== d.pointerId) return;
    keepOnScreen(ref.current, {
      x: d.from.x + event.clientX - d.start.x,
      y: d.from.y + event.clientY - d.start.y,
    });
  }, []);

  const handlePointerUp = useCallback((event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
  }, []);

  const handleFlip = useCallback(() => {
    const s = useMapStore.getState();
    // In its corner it goes to the other corner; elsewhere it turns about the button.
    if (!isScaleBarInCorner(s.scaleBar)) pivot.current = middleOf(flipRef.current);
    s.flipScaleBar();
  }, []);

  const handleReset = useCallback(() => {
    const s = useMapStore.getState();
    if (!isScaleBarInCorner(s.scaleBar)) s.resetScaleBar();
  }, []);

  const FlipIcon = vertical ? ArrowLeftRight : ArrowUpDown;
  const Grip = vertical ? GripHorizontal : GripVertical;
  const iconSize = theme.scaleBarPx.buttonIcon;

  return (
    <Placed
      ref={ref}
      $on={on}
      $vertical={vertical}
      $dragging={dragging}
      $glide={glide}
      $wide={wide}
      style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
      role="group"
      aria-label={t.scaleBar.name}
      aria-hidden={!on}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      {...(on ? { [KEEP_CLEAR_ATTRIBUTE]: "" } : {})}
    >
      <GripMark $vertical={vertical} aria-hidden="true">
        <Grip size={theme.scaleBarPx.grip} />
      </GripMark>
      <Scale
        $vertical={vertical}
        // As long as its ruler, either way: its size comes from the ruler's.
        style={
          vertical
            ? // The 0 label is centred on the ruler's bottom end, and its digits keep
              // CONTENT_GAP_PX from the divider: in whole pixels, like the ruler.
              { paddingBottom: Math.round(DIGIT_HALF_EM * fontPx) + CONTENT_GAP_PX }
            : { paddingRight: endRoomPx }
        }
        role="img"
        aria-label={`${t.scaleBar.name}: ${format(km)} ${UNIT}`}
      >
        <Track $vertical={vertical}>
          <Ruler $vertical={vertical} style={length}>
            {Array.from({ length: BLOCKS }, (_, i) => (
              <Block key={i} $filled={i % 2 === 0} />
            ))}
          </Ruler>
          <UnitMark ref={unitRef} aria-hidden="true">
            {UNIT}
          </UnitMark>
        </Track>
        <Labels $vertical={vertical} style={length} aria-hidden="true">
          <Label $vertical={vertical} $at={0}>
            0
          </Label>
          {middleShown && (
            <Label $vertical={vertical} $at={50}>
              {middleLabel}
            </Label>
          )}
          <Label ref={endLabelRef} $vertical={vertical} $at={100}>
            {endLabel}
          </Label>
        </Labels>
      </Scale>
      <Divider $vertical={vertical} aria-hidden="true" />
      <Buttons $vertical={vertical}>
        <Button
          ref={flipRef}
          type="button"
          aria-label={t.scaleBar.flip[vertical ? "vertical" : "horizontal"]}
          onClick={handleFlip}
        >
          <FlipIcon size={iconSize} aria-hidden="true" />
        </Button>
        <ButtonDivider $vertical={vertical} aria-hidden="true" />
        <Button
          type="button"
          aria-label={t.scaleBar.reset}
          // Not `disabled`, like the zoom pill's reset: it stays focusable and says why.
          aria-disabled={inCorner}
          onClick={handleReset}
        >
          <RotateCcw size={iconSize} aria-hidden="true" />
        </Button>
      </Buttons>
    </Placed>
  );
}

/** About how wide a digit or a dot is, in em: the labels use tabular figures. */
const DIGIT_EM = 0.6;

/** About how wide a label is, in CSS pixels: enough to keep two apart. */
const textWidthPx = (text: string, fontPx: number) => text.length * DIGIT_EM * fontPx;
/** Room beside the upright ruler for its labels: "2.000" the longest, in tabular figures. */
const LABEL_ROOM_EM = 2.75;
/** The least space between two upright labels. */
const LABEL_GAP_PX = 4;
/** Upright: the space between the ruler and its labels. */
const LABEL_GAP_X_PX = 8;
/**
 * The space between the ruler's end and "km", the same either way it lies. Upright, "km"
 * is drawn a little above the bottom of its line, so the line moves down by that much.
 */
const UNIT_GAP_PX = 6;
const UNIT_DESCENT_PX = 1;
/**
 * The space between what's drawn and the divider before the buttons: after "km" or the
 * end label lying flat, under the 0 label upright.
 */
const CONTENT_GAP_PX = 12;
/** The sliver of space a letter carries past its right edge. */
const LETTER_SPACE_PX = 1;
/** How far a label's digits reach past its middle: about half their height, in em. */
const DIGIT_HALF_EM = 0.4;

const Placed = styled.div<{
  $on: boolean;
  $vertical: boolean;
  $dragging: boolean;
  $glide: boolean;
  $wide: boolean;
}>`
  position: fixed;
  display: flex;
  border: 1px solid ${({ theme }) => theme.colors.controlBorder};
  ${darkGlass}
  /* The buttons' own background shows the press, so it keeps to the bar's round ends. */
  overflow: hidden;
  /* On the kiosk's wide screen, the body size, to read from a step or two away. */
  font-size: ${({ theme, $wide }) => ($wide ? theme.fontSizePx.body : theme.fontSizePx.small)}px;
  line-height: ${({ theme }) => theme.lineHeight.snug};
  font-variant-numeric: tabular-nums;
  /* The finger drags the bar, not the page. */
  touch-action: none;
  cursor: ${({ $dragging }) => ($dragging ? "grabbing" : "grab")};
  ${({ $vertical }) =>
    $vertical
      ? css`
          /* Above the © button, lined up with it. */
          bottom: ${SCALE_BAR_UPRIGHT_BOTTOM_PX}px;
          left: ${besideNewsDrawer(SCREEN_MARGIN_PX)};
          flex-direction: column;
          align-items: stretch;
          /* As wide as its two buttons and the divider between them, border included. */
          box-sizing: border-box;
          width: ${({ theme }) => 2 * theme.scaleBarPx.button + 1 + 2}px;
          /* Rounded, not a pill: a pill's round top would cut into the top label. */
          border-radius: ${({ theme }) => theme.radiusPx.dock}px;
        `
      : css`
          /* Right of the © button, as tall as it, so the two line up. */
          bottom: ${SCREEN_MARGIN_PX}px;
          left: ${besideNewsDrawer(SCALE_BAR_LEFT_PX)};
          height: ${ROUND_BUTTON_SIZE_PX}px;
          box-sizing: border-box;
          align-items: center;
          border-radius: ${({ theme }) => theme.radiusPx.pill}px;
        `}
  /* Off, and fading out, touches go through to the map. */
  pointer-events: ${({ $on }) => ($on ? "auto" : "none")};
  opacity: ${({ $on }) => ($on ? 1 : 0)};
  visibility: ${({ $on }) => ($on ? "visible" : "hidden")};
  /*
   * Hidden only once faded out, and shown at once on the way in. It follows the finger
   * at once, and glides when it's put back in its corner.
   */
  transition: ${({ $on, $glide }) =>
    [
      $on
        ? `opacity ${FADE_IN_SECONDS}s ease-out, visibility 0s`
        : `opacity ${FADE_OUT_SECONDS}s ease-in, visibility 0s linear ${FADE_OUT_SECONDS}s`,
      `transform ${$glide ? GLIDE_HOME_SECONDS : 0}s ease-out`,
    ].join(", ")};
`;

/** The dots that say it can be dragged: at its start lying flat, on top upright. */
const GripMark = styled.span<{ $vertical: boolean }>`
  display: grid;
  place-items: center;
  color: ${({ theme }) => theme.colors.textMuted};
  ${({ $vertical }) => ($vertical ? "padding: 6px 0 0;" : "padding: 0 2px 0 8px;")}
`;

/**
 * The ruler, "km" past its end, and its labels: under it lying flat, beside it upright,
 * with 0 at the left or bottom.
 */
const Scale = styled.div<{ $vertical: boolean }>`
  display: flex;
  box-sizing: content-box;
  ${({ $vertical }) =>
    $vertical
      ? css`
          flex-direction: row;
          align-items: flex-end;
          /* The ruler and its labels, centred in the width the buttons give it. */
          justify-content: center;
          gap: ${LABEL_GAP_X_PX}px;
          /* "km" above the ruler gives the top label room. The bottom is set inline. */
          padding-top: 4px;
        `
      : css`
          flex-direction: column;
          gap: 3px;
          padding-left: 4px;
        `}
`;

/** The ruler with "km" past its end: after it lying flat, above it upright. */
const Track = styled.div<{ $vertical: boolean }>`
  display: flex;
  align-items: center;
  gap: ${({ $vertical }) => ($vertical ? UNIT_GAP_PX - UNIT_DESCENT_PX : UNIT_GAP_PX)}px;
  flex-direction: ${({ $vertical }) => ($vertical ? "column-reverse" : "row")};
`;

const Ruler = styled.div<{ $vertical: boolean }>`
  display: flex;
  /* Upright, it runs from 0 at the bottom to the end at the top. */
  flex-direction: ${({ $vertical }) => ($vertical ? "column-reverse" : "row")};
  flex-shrink: 0;
  box-sizing: border-box;
  ${({ $vertical, theme }) =>
    $vertical
      ? `width: ${theme.scaleBarPx.thickness}px;`
      : `height: ${theme.scaleBarPx.thickness}px;`}
  border: 1px solid ${({ theme }) => theme.colors.scaleBar};
`;

const Block = styled.div<{ $filled: boolean }>`
  flex: 1;
  background-color: ${({ theme, $filled }) => ($filled ? theme.colors.scaleBar : "transparent")};
`;

/** The labels are absolutely placed along the ruler, so this sets the room they take. */
const Labels = styled.div<{ $vertical: boolean }>`
  position: relative;
  flex-shrink: 0;
  ${({ $vertical, theme }) =>
    $vertical ? `width: ${LABEL_ROOM_EM}em;` : `height: ${theme.lineHeight.snug}em;`}
`;

/** Centred on its point on the ruler, `$at` percent along it. */
const Label = styled.span<{ $vertical: boolean; $at: number }>`
  position: absolute;
  white-space: nowrap;
  ${({ $vertical, $at }) =>
    $vertical
      ? `left: 0; bottom: ${$at}%; transform: translateY(50%);`
      : `top: 0; left: ${$at}%; transform: translateX(-50%);`}
`;

/** The unit once, at the ruler's end, so the numbers stay bare. */
const UnitMark = styled.span`
  line-height: 1;
  white-space: nowrap;
`;

/**
 * Between the ruler and its buttons: across the whole bar, in its edge colour, like the
 * zoom pill's divider before its spin button.
 */
const Divider = styled.span<{ $vertical: boolean }>`
  flex-shrink: 0;
  align-self: stretch;
  background-color: ${({ theme }) => theme.colors.controlBorder};
  ${({ $vertical }) => ($vertical ? "height: 1px;" : "width: 1px;")}
`;

/** The two buttons side by side, centred along the upright bar's bottom. */
const Buttons = styled.div<{ $vertical: boolean }>`
  display: flex;
  align-items: center;
  ${({ $vertical }) => $vertical && "justify-content: center;"}
`;

/** Between the two buttons: half their height, like the zoom pill's dividers. */
const ButtonDivider = styled.span<{ $vertical: boolean }>`
  flex-shrink: 0;
  width: 1px;
  height: ${({ theme }) => theme.scaleBarPx.button / 2}px;
  background-color: ${({ theme }) => theme.colors.glassBorder};
`;

/** Fills the bar's height and lights up under the finger, like the zoom pill's buttons. */
const Button = styled.button`
  display: grid;
  place-items: center;
  /* The same square either way the bar lies. */
  flex: none;
  width: ${({ theme }) => theme.scaleBarPx.button}px;
  height: ${({ theme }) => theme.scaleBarPx.button}px;
  border: none;
  background-color: transparent;
  color: ${({ theme }) => theme.colors.text};
  cursor: pointer;
  transition:
    background-color 0.25s ease-out,
    color 0.25s ease-out;

  svg {
    transition: transform 0.2s ease-out;
  }

  @media (hover: hover) {
    &:hover:not([aria-disabled="true"]) {
      background-color: ${({ theme }) => theme.colors.text};
      color: ${({ theme }) => theme.colors.background};
    }
  }

  /* Lights up at once and presses in, and stays lit while held. */
  &:active:not([aria-disabled="true"]) {
    background-color: ${({ theme }) => theme.colors.text};
    color: ${({ theme }) => theme.colors.background};
    transition-duration: 0s;

    svg {
      transform: scale(0.85);
      transition-duration: 0.06s;
    }
  }

  &[aria-disabled="true"] {
    color: ${({ theme }) => theme.colors.disabled};
    cursor: default;
  }

  /* Inside the bar, as overflow: hidden would clip an outline outside it. */
  ${focusRing(-4)}
`;
