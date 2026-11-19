/*
 * HtmlOverlay: HTML on top of the map that belongs to a place on it, e.g. a
 * location's chips or the info box of one of its activities.
 *
 * It wraps drei's <Html>, which renders a DOM element from inside the Canvas and
 * repositions it every frame. The caller only says where the overlay goes
 * (`place`) and what it shows (`children`). This component handles what every
 * such overlay needs:
 *
 * - Theme: <Html> renders its children in a separate React root, which R3F's
 *   context bridge doesn't reach. So the styled-components theme is read here, in
 *   the Canvas's own tree, and provided again inside.
 * - Taps: <Html> adds its element inside the canvas's wrapper, where R3F listens
 *   for pointer events (see R3F's Canvas, eventSource). A tap on the overlay would
 *   otherwise also reach the pin behind it, or BackgroundTap, which collapses
 *   everything. Pointer events stop at the overlay.
 * - Touches: a finger on the overlay counts as touching the screen, so background
 *   refetches wait for it, as they do for the map.
 * - Size: `place` gets the overlay's measured size. The overlay stays hidden until
 *   it has been measured, so it never shows for a frame in the wrong place.
 * - Horizon: it fades out together with the pin at `fadeAt` as the globe turns
 *   it away, and stops taking taps once (nearly) faded, like the pin.
 *
 * Its per-frame work runs at the default useFrame priority, after CameraRig (-1),
 * so it always uses this frame's camera.
 */

import {
  useCallback,
  useRef,
  type ComponentProps,
  type PointerEvent,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { ThemeProvider, useTheme } from "styled-components";
import type { Camera } from "three";

import { useMapStore } from "../hooks/store/mapStore";
import { horizonOpacity, MIN_TAPPABLE_OPACITY, toFrame } from "../lib/geo";
import { easedMorph } from "../lib/morph";
import type { LatLng } from "../types/geo";
import type { ScreenPoint, ScreenSize } from "../types/screen";

/** The signature drei's <Html> calls to place its element on screen. */
type CalculatePosition = NonNullable<ComponentProps<typeof Html>["calculatePosition"]>;

/** Keeps a pointer event from bubbling on to R3F's listeners on the canvas's wrapper. */
const stop = (event: SyntheticEvent) => event.stopPropagation();

const handlePointerDown = (event: PointerEvent) => {
  stop(event);
  useMapStore.getState().touchStart(event.timeStamp);
};
const handlePointerUp = (event: PointerEvent) => {
  stop(event);
  useMapStore.getState().touchEnd(event.timeStamp);
};

interface HtmlOverlayProps {
  /**
   * The overlay's top-left corner in CSS pixels, given its measured size, the
   * canvas's size and this frame's camera. Called every frame.
   */
  place: (box: ScreenSize, screen: ScreenSize, camera: Camera) => ScreenPoint;
  /** The place on the map this overlay belongs to: it fades out as that turns over the horizon. */
  fadeAt: LatLng;
  children: ReactNode;
}

export function HtmlOverlay({ place, fadeAt: { lat, lng }, children }: HtmlOverlayProps) {
  // Available here thanks to R3F's context bridge, but not inside <Html>.
  const theme = useTheme();
  const elementRef = useRef<HTMLDivElement | null>(null);
  // Measured by a ResizeObserver, so placing doesn't read the layout every frame.
  const size = useRef<ScreenSize>({ width: 0, height: 0 });
  const opacity = useRef(-1);

  const measure = useCallback((element: HTMLDivElement) => {
    elementRef.current = element;
    const observer = new ResizeObserver(([entry]) => {
      const [{ inlineSize, blockSize }] = entry.borderBoxSize;
      size.current = { width: inlineSize, height: blockSize };
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      elementRef.current = null;
    };
  }, []);

  const calculatePosition: CalculatePosition = (_group, camera, screen) => {
    const { x, y } = place(size.current, screen, camera);
    return [x, y];
  };

  useFrame(({ camera }) => {
    const element = elementRef.current;
    if (!element) return;
    const s = useMapStore.getState();
    const at = toFrame(lat, lng, s);
    const next =
      size.current.width === 0 ? 0 : horizonOpacity(at.lat, at.lng, easedMorph(s), camera.position);
    if (next === opacity.current) return;
    opacity.current = next;
    element.style.opacity = String(next);
    element.style.visibility = next > 0 ? "visible" : "hidden";
    element.style.pointerEvents = next >= MIN_TAPPABLE_OPACITY ? "auto" : "none";
  });

  return (
    // zIndex 0 keeps overlays under the fixed UI (e.g. ViewToggle) instead of drei's default of on top.
    <Html calculatePosition={calculatePosition} zIndexRange={[0, 0]}>
      <ThemeProvider theme={theme}>
        <div
          ref={measure}
          // Starts hidden: useFrame shows it once it has been measured.
          style={{ visibility: "hidden" }}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerMove={stop}
          onClick={stop}
          onDoubleClick={stop}
          onWheel={stop}
          onContextMenu={stop}
        >
          {children}
        </div>
      </ThemeProvider>
    </Html>
  );
}
