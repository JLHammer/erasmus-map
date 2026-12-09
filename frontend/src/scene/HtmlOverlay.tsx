/*
 * HtmlOverlay: HTML on top of the map that belongs to a place on it, e.g. a
 * location's chips or the activity panel for one of its activities.
 *
 * It wraps drei's <Html>, which renders a DOM element from inside the Canvas and
 * repositions it every frame. The caller only says where the overlay goes
 * (`place`) and what it shows (`children`).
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
import { useSettingsStore } from "../hooks/store/settingsStore";
import { useFade } from "../hooks/useFade";
import { horizonOpacity, MIN_TAPPABLE_OPACITY, toFrame } from "../lib/map/geo";
import { easedMorph } from "../lib/map/morph";
import { handlePanelPointerDown, handlePanelPointerUp } from "../lib/overlay/panelTouch";
import type { LatLng } from "../types/geo";
import type { ScreenPoint, ScreenSize } from "../types/screen";

/** The signature drei's <Html> calls to place its element on screen. */
type CalculatePosition = NonNullable<ComponentProps<typeof Html>["calculatePosition"]>;

/** Keeps a pointer event from bubbling on to R3F's listeners on the canvas's wrapper. */
const stop = (event: SyntheticEvent) => event.stopPropagation();

const handlePointerDown = (event: PointerEvent) => {
  stop(event);
  handlePanelPointerDown(event);
};
const handlePointerUp = (event: PointerEvent) => {
  stop(event);
  handlePanelPointerUp(event);
};

interface HtmlOverlayProps {
  /**
   * The overlay's top-left corner in CSS pixels, given its measured size, the
   * canvas's size and this frame's camera. Called every frame.
   */
  place: (size: ScreenSize, screen: ScreenSize, camera: Camera) => ScreenPoint;
  /** The place on the map this overlay belongs to: it fades out as that turns over the horizon. */
  fadeAt: LatLng;
  /**
   * Its stacking level against the fixed UI: 0 (the default) under it, 1 over the
   * docks, for a panel-like overlay in a side column (the activity panel).
   */
  layer?: 0 | 1;
  children: ReactNode;
}

export function HtmlOverlay({
  place,
  fadeAt: { lat, lng },
  layer = 0,
  children,
}: HtmlOverlayProps) {
  // Available here thanks to R3F's context bridge, but not inside <Html>: it renders into
  // a React root of its own, so it gets only the contexts passed in below (the theme).
  // React Query's isn't, so a chip or panel that runs a query needs its
  // QueryClientProvider passed in the same way.
  const theme = useTheme();
  const elementRef = useRef<HTMLDivElement | null>(null);
  // Measured by a ResizeObserver, so placing doesn't read the layout every frame.
  const size = useRef<ScreenSize>({ width: 0, height: 0 });
  const opacity = useRef(-1);

  const measure = useCallback((element: HTMLDivElement) => {
    elementRef.current = element;
    const observer = new ResizeObserver(([entry]) => {
      const box = entry?.borderBoxSize[0];
      if (box) size.current = { width: box.inlineSize, height: box.blockSize };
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

  const shown = useSettingsStore((s) => s.pins);
  const fade = useFade(shown);

  useFrame(({ camera }) => {
    const element = elementRef.current;
    if (!element) return;
    const s = useMapStore.getState();
    const at = toFrame(lat, lng, s);
    const next =
      size.current.width === 0
        ? 0
        : horizonOpacity(at.lat, at.lng, easedMorph(s), camera.position) * fade.current;
    if (next === opacity.current) return;
    opacity.current = next;
    element.style.opacity = String(next);
    element.style.visibility = next > 0 ? "visible" : "hidden";
    element.style.pointerEvents = shown && next >= MIN_TAPPABLE_OPACITY ? "auto" : "none";
  });

  return (
    // zIndex 0 keeps overlays under the fixed UI (e.g. ViewToggle) instead of drei's
    // default of on top.
    <Html calculatePosition={calculatePosition} zIndexRange={[layer, layer]}>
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
