/*
 * placement.ts: where the overlay UI goes on screen.
 *
 * - The activity panel sits on the right, vertically centred. Its right edge
 *   lines up with the right edge of the info button above it, as both keep
 *   SCREEN_MARGIN_PX from the screen edge.
 * - A location's chips sit beside its pin, on the left by default, so they stay
 *   clear of the activity panel on the right.
 *
 * Everything is kept inside the screen. All values are CSS pixels, measured from
 * the top-left corner of the canvas.
 */

import { theme } from "../../styles/theme";
import type { ScreenBox, ScreenPoint, ScreenSize } from "../../types/screen";

/**
 * Space kept free between the screen edges and the overlay UI (the activity panel, the
 * view toggle).
 */
export const SCREEN_MARGIN_PX = 16;
/** A closed dock's icon (ui/DockButton.tsx): this far from the screen's edge, nearer than the margin. */
export const DOCK_ICON_EDGE_PX = SCREEN_MARGIN_PX - 8;
/**
 * A panel's width (ui/Panel.tsx), also the news drawer's room on the map (newsDrawer.ts),
 * and a photo's height inside it, in CSS pixels. Photos are fetched at twice that, for
 * a high-DPI screen.
 */
export const PANEL_WIDTH_PX = 400;
export const PHOTO_HEIGHT_PX = 225;
/** Space between a pin's centre line and the chips beside it, clear of the expanded pin's halo. */
export const PIN_GAP_PX = 32;

/** Round icon buttons (styles/roundButton.ts): big enough for a finger. */
export const ROUND_BUTTON_SIZE_PX = 44;

/** One side of a Toggle (ui/Toggle.tsx), and the space round its knob. */
export const TOGGLE_OPTION_WIDTH_PX = 44;
export const TOGGLE_KNOB_INSET_PX = 4;

/** The zoom buttons (ui/CameraControls.tsx): bigger than the round buttons, as zooming is the map's main control. */
export const ZOOM_BUTTON_SIZE_PX = 56;
/**
 * The space between the zoom pill's round ends and the icons at them. The sky
 * calendar's clock pill keeps the same space at its ends.
 */
export const ZOOM_PILL_END_PADDING_PX = (ZOOM_BUTTON_SIZE_PX - theme.iconPx.zoomButton) / 2;

/**
 * The zoom pill's full height: its buttons plus its 1px border, top and bottom. The
 * sky calendar's clock pill is as tall, so the two pills match.
 */
export const ZOOM_PILL_HEIGHT_PX = ZOOM_BUTTON_SIZE_PX + 2;

/** Space between buttons that sit side by side along the screen's top edge. */
export const BUTTON_GAP_PX = 12;

/**
 * The top of a panel placed below the buttons along the screen's top edge (the news,
 * information and settings panels).
 */
export const PANEL_TOP_PX = SCREEN_MARGIN_PX + ROUND_BUTTON_SIZE_PX + BUTTON_GAP_PX;

/**
 * The bottom of a panel placed just above the buttons in the bottom corners: the
 * credits panel, and the news and settings columns that fill each side.
 */
export const PANEL_BOTTOM_PX = SCREEN_MARGIN_PX + ROUND_BUTTON_SIZE_PX + BUTTON_GAP_PX;

/**
 * The DA/EN toggle sits just right of the news button (or in the corner when there's no
 * news), measured with the news drawer closed.
 */
export const LANGUAGE_TOGGLE_LEFT_PX = SCREEN_MARGIN_PX + ROUND_BUTTON_SIZE_PX + BUTTON_GAP_PX;

/**
 * The scale bar (ui/ScaleBar.tsx) sits just right of the © button in the bottom-left
 * corner, measured with the news drawer closed.
 */
export const SCALE_BAR_LEFT_PX = SCREEN_MARGIN_PX + ROUND_BUTTON_SIZE_PX + BUTTON_GAP_PX;

/**
 * Standing upright, the scale bar's corner is above the © button instead, lined up with
 * its left edge: as far up as the panels above the bottom buttons start.
 */
export const SCALE_BAR_UPRIGHT_BOTTOM_PX = PANEL_BOTTOM_PX;

/**
 * From this screen width the scale bar's ruler may be its longest
 * (theme.scaleBarPx.maxLength). On a narrower screen it keeps clear of the zoom pill,
 * with the news drawer open, by being shorter (maxLengthNarrow).
 */
export const SCALE_BAR_WIDE_SCREEN_PX = 1600;

/**
 * Keeps an overlay inside the screen margins along one axis. One too big for the
 * screen is aligned to the start margin (left or top).
 */
function keepInside(start: number, size: number, screenSize: number) {
  return Math.max(SCREEN_MARGIN_PX, Math.min(start, screenSize - SCREEN_MARGIN_PX - size));
}

/** The top-left corner for the side panel: against the right margin, vertically centred. */
export function sidePanelPosition(size: ScreenSize, screen: ScreenSize): ScreenPoint {
  return {
    x: keepInside(screen.width - SCREEN_MARGIN_PX - size.width, size.width, screen.width),
    y: keepInside((screen.height - size.height) / 2, size.height, screen.height),
  };
}

/**
 * The top-left corner for an overlay beside a point (a pin), vertically centred on it:
 * left of the point, or right of it when there's room only there.
 */
export function besidePoint(point: ScreenPoint, size: ScreenSize, screen: ScreenSize): ScreenPoint {
  const left = point.x - PIN_GAP_PX - size.width;
  const right = point.x + PIN_GAP_PX;
  const fitsLeft = left >= SCREEN_MARGIN_PX;
  const fitsRight = right + size.width <= screen.width - SCREEN_MARGIN_PX;
  return {
    x: keepInside(!fitsLeft && fitsRight ? right : left, size.width, screen.width),
    y: keepInside(point.y - size.height / 2, size.height, screen.height),
  };
}

/** Seconds between looking at where the panels and controls are (UiBounds). */
export const UI_CHECK_SECONDS = 0.5;

/**
 * Marks a control floating over the map (a corner button, a toggle, the zoom buttons, a
 * dock) so the names on the map keep clear of it, like they do of the panels.
 */
export const KEEP_CLEAR_ATTRIBUTE = "data-keep-clear";

/**
 * What the names keep clear of: the panels (the side panels, the news drawer and the
 * activity panel) and the marked controls.
 */
const UI_SELECTOR = `aside, article, [${KEEP_CLEAR_ATTRIBUTE}]`;

/**
 * Where the open panels and the controls over the map are on screen, for the names on
 * the map to keep clear of (scene/Labels.tsx, and the map seams' names in
 * scene/debug/MapSeams.tsx). A name under one couldn't be read, or only in part, and
 * would only push out names that can. The canvas fills the page, so page and canvas
 * positions are the same.
 *
 * Only the outermost ones count: the news items in the news drawer are articles too,
 * and a panel has switches and toggles, but inside it. One with no size (e.g. not laid
 * out yet, or the map's status line with nothing to say) doesn't count either.
 *
 * Looking up where they are makes the browser lay out the page, so it's done at most
 * every UI_CHECK_SECONDS rather than every frame. A panel sliding in is caught up with
 * within that time, and the names it covers fade out then.
 */
export class UiBounds {
  private bounds: ScreenBox[] = [];
  private age = Infinity;

  /** Their boxes, looked up anew when they're older than UI_CHECK_SECONDS. */
  get(delta: number): readonly ScreenBox[] {
    this.age += delta;
    if (this.age >= UI_CHECK_SECONDS) {
      this.bounds = [];
      for (const element of document.querySelectorAll(UI_SELECTOR)) {
        if (element.parentElement?.closest(UI_SELECTOR)) continue;
        const { left, top, right, bottom } = element.getBoundingClientRect();
        if (right > left && bottom > top) this.bounds.push({ left, top, right, bottom });
      }
      this.age = 0;
    }
    return this.bounds;
  }
}
