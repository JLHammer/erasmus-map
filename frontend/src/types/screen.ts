/** A point on screen, from the top-left corner of the canvas. */
export interface ScreenPoint {
  x: number;
  y: number;
}

/** Dimensions of the screen. */
export interface ScreenSize {
  width: number;
  height: number;
}

/** A box on screen. */
export interface ScreenBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** One piece of a line on screen. */
export interface ScreenSegment {
  from: ScreenPoint;
  to: ScreenPoint;
}
