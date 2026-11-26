/*
 * lineLabels.ts: where a line's name goes on screen, for the debug overlay
 * (scene/debug/MapSeams.tsx).
 *
 * A name sits just beside its line, at the height on screen the line prefers, or as
 * near to it as there's room: whole on screen, and clear of the names and panels
 * placed before it. So it stays put on screen while the map moves under it. All sizes
 * are CSS pixels, measured from the top-left corner of the canvas.
 */

import type { ScreenPoint, ScreenSize } from "../types/screen";
import { boxAt, type LabelPlacer, type ScreenBox } from "./labels";

/** One piece of a line on screen. */
export interface ScreenSegment {
  from: ScreenPoint;
  to: ScreenPoint;
}

export type LabelSide = "left" | "right";

/** Space between a line and its name. */
const LINE_GAP_PX = 6;
/**
 * Names stay this far from the left and right edges of the screen. Less than the gap, so
 * there's room beside a line along the edge itself (the cut, on the zoomed-out flat map).
 */
const SIDE_MARGIN_PX = 2;
/** Names stay out of the rows of buttons along the top and bottom of the screen. */
const BUTTON_ROW_PX = 72;
/** The space between the heights tried. */
const HEIGHT_STEP_PX = 24;

/** Where a line crosses the height `y` on screen: the x of each crossing. */
export function crossingsAt(line: readonly ScreenSegment[], y: number): number[] {
  const xs: number[] = [];
  for (const { from, to } of line) {
    // One end counts and the other doesn't, so a crossing right between two segments counts once.
    if (from.y < y === to.y < y) continue;
    xs.push(from.x + ((y - from.y) / (to.y - from.y)) * (to.x - from.x));
  }
  return xs;
}

/** The heights to try, the preferred one first and then further and further from it. */
export function heightsToTry(preferred: number, top: number, bottom: number): number[] {
  const heights: number[] = [];
  for (let d = 0; preferred - d >= top || preferred + d <= bottom; d += HEIGHT_STEP_PX) {
    for (const y of d === 0 ? [preferred] : [preferred - d, preferred + d]) {
      if (y >= top && y <= bottom) heights.push(y);
    }
  }
  return heights;
}

interface LineLabel {
  line: readonly ScreenSegment[];
  label: ScreenSize;
  /** The side of the line tried first. */
  side: LabelSide;
  /** As a share of the screen's height, from the top. */
  preferredHeight: number;
}

/** Places a line's name, and returns its box. null when there's no room for it. */
export function placeLineLabel(
  { line, label, side, preferredHeight }: LineLabel,
  screen: ScreenSize,
  placer: LabelPlacer,
): ScreenBox | null {
  const heights = heightsToTry(
    preferredHeight * screen.height,
    BUTTON_ROW_PX + label.height / 2,
    screen.height - BUTTON_ROW_PX - label.height / 2,
  );
  const right = LINE_GAP_PX;
  const left = -label.width - LINE_GAP_PX;
  const offsets = side === "right" ? [right, left] : [left, right];
  for (const y of heights) {
    for (const x of crossingsAt(line, y)) {
      for (const offsetX of offsets) {
        const box = boxAt(
          { x, y },
          { x: offsetX, y: -label.height / 2 },
          label.width,
          label.height,
        );
        const fits = box.left >= SIDE_MARGIN_PX && box.right <= screen.width - SIDE_MARGIN_PX;
        if (fits && placer.tryPlace(box)) return box;
      }
    }
  }
  return null;
}
