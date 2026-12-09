/*
 * lineLabels.ts: where a line's label goes on screen: the debug overlay's line names
 * (scene/debug/MapSeams.tsx) and the sun-time lines' hours (scene/Labels.tsx).
 *
 * A name sits just beside its line, at the height on screen the line prefers, or as
 * near to it as there's room: whole on screen, and clear of the names and panels
 * placed before it. So it stays put on screen while the map moves under it. All sizes
 * are CSS pixels, measured from the top-left corner of the canvas.
 */

import type { Camera, Mesh } from "three";

import type { LabelSide } from "../../types/labels";
import type { ScreenBox, ScreenPoint, ScreenSegment, ScreenSize } from "../../types/screen";
import { unitsPerPixel } from "../camera/zoom";
import { boxAt, type LabelPlacer } from "../markers/labels";
import { viewShiftOf } from "../overlay/newsDrawer";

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

/**
 * The box of an upright label beside a point on a line, LINE_GAP_PX clear of it: to its
 * right or left, centred on it top to bottom.
 */
export function besideBox(point: ScreenPoint, label: ScreenSize, side: LabelSide): ScreenBox {
  const offsetX = side === "right" ? LINE_GAP_PX : -label.width - LINE_GAP_PX;
  return boxAt(point, { x: offsetX, y: -label.height / 2 }, label.width, label.height);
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
  const sides: LabelSide[] = side === "right" ? ["right", "left"] : ["left", "right"];
  for (const y of heights) {
    for (const x of crossingsAt(line, y)) {
      for (const tried of sides) {
        const box = besideBox({ x, y }, label, tried);
        const fits = box.left >= SIDE_MARGIN_PX && box.right <= screen.width - SIDE_MARGIN_PX;
        if (fits && placer.tryPlace(box)) return box;
      }
    }
  }
  return null;
}

/** Places a quad measured in CSS pixels at a box on screen, facing the camera. */
export function placeOnScreen(
  mesh: Mesh,
  box: ScreenBox,
  camera: Camera,
  screen: ScreenSize,
  altitude: number,
) {
  // On the plane through the middle of the picture (the screen's, unless the news
  // drawer has shifted it: lib/overlay/newsDrawer.ts), where a pixel is `scale` units.
  const scale = unitsPerPixel(altitude, screen.height);
  const x = (box.left + box.right) / 2 - screen.width / 2 - viewShiftOf(camera);
  const y = (box.top + box.bottom) / 2 - screen.height / 2;
  mesh.position
    .set(x * scale, -y * scale, -altitude)
    .applyQuaternion(camera.quaternion)
    .add(camera.position);
  mesh.quaternion.copy(camera.quaternion);
  mesh.scale.setScalar(scale);
}

/**
 * The box of an upright label beside a point on a line that runs in `direction` on
 * screen: LINE_GAP_PX clear of the line, measured square to it, so a label beside a line
 * that runs sideways sits above or below it rather than on it. It goes on the side
 * `toward` lies on, or the other one with `otherSide`.
 */
export function besideLineBox(
  point: ScreenPoint,
  direction: ScreenPoint,
  toward: ScreenPoint,
  label: ScreenSize,
  otherSide = false,
): ScreenBox {
  const length = Math.hypot(direction.x, direction.y) || 1;
  // Square to the line, pointing to the side `toward` is on.
  let nx = -direction.y / length;
  let ny = direction.x / length;
  const flip = nx * (toward.x - point.x) + ny * (toward.y - point.y) < 0;
  if (flip !== otherSide) {
    nx = -nx;
    ny = -ny;
  }
  // How far the box reaches towards the line from its middle, plus the gap.
  const reach = LINE_GAP_PX + (Math.abs(nx) * label.width + Math.abs(ny) * label.height) / 2;
  const x = point.x + nx * reach;
  const y = point.y + ny * reach;
  return {
    left: x - label.width / 2,
    right: x + label.width / 2,
    top: y - label.height / 2,
    bottom: y + label.height / 2,
  };
}
