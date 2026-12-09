/*
 * newsDrawer.ts: the news panel as a drawer down the left-hand side, and the map
 * making room for it.
 *
 * "The drawer" is the news panel sliding in from the left, on any screen. Only a wide
 * one has room for the map beside it (roomBesideNewsDrawer).
 *
 * On a wide screen the news panel fills the left-hand side from top to bottom, against
 * the screen's top, bottom and left edges. The
 * things on that side (the news button, the DA/EN toggle, the left dock and the ©)
 * slide out with its edge, and the map moves over to the middle of the space that's
 * left, between the drawer's edge and the right edge of the screen. On a narrow screen
 * there's no room beside it, so the panel opens over the map below the buttons, and
 * nothing else moves.
 *
 * The page slides with one CSS property, --news-progress (GlobalStyle), and the camera
 * reads it every frame of a slide (CameraRig, followNewsDrawer), so the two move as one.
 *
 * The map moves with a view offset: the picture is shifted sideways, like a shifted
 * camera lens, without turning the globe or resizing the canvas. Pins, labels and
 * taps follow by themselves, as they go through the camera's projection.
 */

import type { Camera, PerspectiveCamera } from "three";

import { PANEL_WIDTH_PX } from "./placement";

/** The narrowest screen, in CSS pixels, with room for the drawer and the map beside it. */
export const NEWS_DRAWER_MIN_SCREEN_PX = 960;

/** How long the drawer takes to slide open or shut. */
export const NEWS_DRAWER_SECONDS = 0.5;

/** easeInOutSine as a CSS timing function: a gentle start and stop. */
export const NEWS_DRAWER_EASING = "cubic-bezier(0.37, 0, 0.63, 1)";

/** The open drawer's width: against the screen's left edge, so also where its right edge is. */
export const NEWS_DRAWER_WIDTH_PX = PANEL_WIDTH_PX;

/**
 * How far the things beside the drawer move out: its whole width, so they keep the
 * same distance from its edge as they kept from the screen's.
 */
export const NEWS_DRAWER_PUSH_PX = NEWS_DRAWER_WIDTH_PX;

/**
 * A CSS `left` for something on the left-hand side that moves out with the drawer:
 * `px` from the screen edge with the drawer closed, the same distance from the
 * drawer's edge with it open. It slides along with the drawer, as both follow
 * --news-progress (GlobalStyle). On a narrow screen it stays put.
 */
export const besideNewsDrawer = (px: number) =>
  `calc(${px}px + var(--news-progress) * var(--news-push))`;

/**
 * A CSS `left` for something centred under or over the globe (the zoom buttons, the map
 * status): the screen's middle with the drawer closed, the middle of the space beside
 * it with the drawer open, as the map moves by half the drawer. Use it with
 * `transform: translateX(-50%)`. On a narrow screen it stays put.
 */
export const MAP_CENTER_LEFT = "calc(50% + var(--news-progress) * var(--news-push) / 2)";

/**
 * The screen has room for the map beside the drawer. On a narrower one the drawer opens
 * over the map.
 */
export function roomBesideNewsDrawer(screenWidth: number) {
  return screenWidth >= NEWS_DRAWER_MIN_SCREEN_PX;
}

/**
 * --news-progress as the page has it this frame (eased, 0 = shut, 1 = open), or null
 * when it can't be read. Read in a frame callback, it's the value this frame paints.
 */
export function pageNewsProgress(root: Element = document.documentElement): number | null {
  const value = Number.parseFloat(getComputedStyle(root).getPropertyValue("--news-progress"));
  return Number.isFinite(value) ? value : null;
}

/**
 * The drawer's progress for this frame, taken from the page so the map can't drift
 * from it: the page's slide may start a frame or a few late (a long frame as the panel
 * shows), which a clock of the map's own wouldn't know. Only read while it isn't at
 * where it's heading (`progress` NaN: not known yet), so a still drawer costs nothing.
 */
export function followNewsDrawer(
  progress: number,
  open: boolean,
  readPage: () => number | null = pageNewsProgress,
) {
  const target = open ? 1 : 0;
  if (progress === target) return target;
  return readPage() ?? target;
}

/**
 * How far right the map's middle moves, in CSS pixels: half the open drawer's width,
 * so the map sits in the middle of the space beside it. `progress` is the page's,
 * already eased (followNewsDrawer).
 */
export function viewShiftPx(progress: number, screenWidth: number) {
  return roomBesideNewsDrawer(screenWidth) ? (NEWS_DRAWER_WIDTH_PX / 2) * progress : 0;
}

/**
 * The aspect ratio of the space the map has: the screen less the drawer. The zoom and
 * pan limits use it, so the flat map fits beside the drawer, not behind it.
 */
export function mapAspect(width: number, height: number, shiftPx: number) {
  return (width - 2 * shiftPx) / height;
}

function isPerspective(camera: Camera): camera is PerspectiveCamera {
  return (camera as PerspectiveCamera).isPerspectiveCamera === true;
}

/**
 * Shifts the picture `shiftPx` CSS pixels to the right (see viewShiftPx). Only touches
 * the camera when something changed.
 */
export function applyViewShift(camera: Camera, width: number, height: number, shiftPx: number) {
  if (!isPerspective(camera)) return;
  const view = camera.view;
  if (shiftPx === 0) {
    if (view?.enabled) camera.clearViewOffset();
    return;
  }
  if (
    view?.enabled &&
    view.offsetX === -shiftPx &&
    view.fullWidth === width &&
    view.fullHeight === height
  ) {
    return;
  }
  // The window onto the picture moves left, so the picture moves right.
  camera.setViewOffset(width, height, -shiftPx, 0, width, height);
}

/**
 * The shift a camera has (see applyViewShift), for code that measures from the middle of
 * the picture.
 */
export function viewShiftOf(camera: Camera) {
  return isPerspective(camera) && camera.view?.enabled ? -camera.view.offsetX : 0;
}
