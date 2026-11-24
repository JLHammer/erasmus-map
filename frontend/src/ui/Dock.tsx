/*
 * Dock: a row of switches for the settings people reach for most (those with
 * `place: "dock"` in lib/settings.ts). It's folded away into the layers icon in the
 * middle of the bottom edge (DockButton), so the screen stays calm for passers-by:
 * a tap on the icon opens the dock in its place, and a touch anywhere outside the
 * dock (or Escape, the idle reset, or DOCK_IDLE_CLOSE_MS without anyone using the
 * screen or the dock) folds it back into the icon. It never closes on its own while a
 * finger is held on it or a mouse rests over it.
 *
 * Like the macOS Dock, the icon under the finger grows, its neighbours grow a little less,
 * and the rest stay at their resting size (lib/dock.ts works out the sizes).
 *
 * The screen is touch-only, so there's no hover: a finger pressed on the dock
 * magnifies the icon under it, sliding along the dock moves the bulge, and lifting
 * the finger switches the icon it's on (sliding off the dock first switches
 * nothing). With a mouse it magnifies on hover and switches on a click, which helps
 * while developing. A key press switches the focused icon, as on any button.
 *
 * Each icon shows what's on the map now, like the tiles in the iPhone's Control
 * Center: a switch that is on has a solid dark tile and shows the thing itself in
 * white (a pin); one that is off has a see-through tile and shows it crossed out and
 * dimmed (a crossed-out pin). The name above the
 * magnified icon says what a tap will do ("Hide pins"). Screen readers get a plain
 * switch, named after the setting.
 *
 * The icons grow with a spring, or straight away with reduced motion.
 *
 * Its switches work on their own: a touch on the dock doesn't count as using the
 * screen (see useTouchTracking), so it doesn't stop the idle spin, and switching the
 * spin on starts it at once.
 */

import {
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type MouseEvent,
  type PointerEvent,
} from "react";
import {
  EarthLock,
  Flag,
  FlagOff,
  Globe,
  GlobeOff,
  MapPin,
  MapPinXInside,
  Rotate3d,
  Star,
  StarOff,
  Tag,
  TagX,
  Waves,
} from "lucide-react";
import {
  AnimatePresence,
  motion,
  useAnimationFrame,
  useMotionValue,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import styled, { css } from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { useLanguage } from "../hooks/useLanguage";
import {
  DOCK_ATTRIBUTE,
  DOCK_BUTTON_ID,
  DOCK_GAP_PX,
  DOCK_ICON_PX,
  DOCK_ID,
  DOCK_IDLE_CLOSE_MS,
  DOCK_MAX_SCALE,
  DOCK_PADDING_PX,
  dockFillFor,
  dockIndexAt,
  dockRestCenter,
  dockRestWidth,
  dockScale,
  stepDockFill,
} from "../lib/dock";
import { REDUCED_MOTION } from "../lib/motion";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import { dockKeys, type DockKey } from "../lib/settings";
import { WavesOffIcon } from "./icons/WavesOffIcon";

/** The dock unfolds out of the layers icon: growing from the middle of its bottom edge. */
const UNFOLD = REDUCED_MOTION ? { duration: 0 } : { duration: 0.2, ease: "easeOut" as const };
const FOLDED = { opacity: 0, scale: 0.5 };
const UNFOLDED = { opacity: 1, scale: 1 };

type Icon = ComponentType<{ "aria-hidden"?: "true" }>;

/** Each switch's icons, for the state it's in: `on` while it's on, `off` (crossed out or locked) while it's off. */
const ICONS: Record<DockKey, { on: Icon; off: Icon }> = {
  idleSpin: { on: Rotate3d, off: EarthLock },
  graticule: { on: Globe, off: GlobeOff },
  pins: { on: MapPin, off: MapPinXInside },
  borders: { on: Flag, off: FlagOff },
  coastlines: { on: Waves, off: WavesOffIcon },
  labels: { on: Tag, off: TagX },
  stars: { on: Star, off: StarOff },
};

/** How far above the dock's bottom edge a finger still magnifies: the top of the biggest icon. */
const REACH_UP_PX = DOCK_ICON_PX * DOCK_MAX_SCALE + 2 * DOCK_PADDING_PX;

/** Quick to follow the finger, with a little give, like the macOS Dock. */
const SPRING = { stiffness: 500, damping: 32, mass: 0.6 };

const toggle = (key: DockKey) => {
  const s = useSettingsStore.getState();
  s.setSetting(key, !s[key]);
};

const close = () => useMapStore.getState().setDockOpen(false);
const isInDock = (target: EventTarget | null) =>
  target instanceof Element && target.closest(`[${DOCK_ATTRIBUTE}]`) !== null;

export function Dock() {
  const dockOpen = useMapStore((s) => s.dockOpen);

  // While it's open: a touch outside closes it, and so do Escape and being left alone.
  useEffect(() => {
    if (!dockOpen) return;
    // performance.now() of the last use of the dock, which doesn't count as a touch on
    // the screen. Opening counts, so it doesn't close at once after a quiet spell.
    let lastUse = performance.now();
    // A finger (or mouse button) held down on the dock, and a mouse resting over it:
    // it never closes on its own while either lasts, and the wait starts when they end.
    let pressing = false;
    let hovering = false;
    const handlePointerDown = (event: Event) => {
      if (!isInDock(event.target)) return close();
      pressing = true;
      lastUse = performance.now();
    };
    const handlePointerUp = () => {
      if (!pressing) return;
      pressing = false;
      lastUse = performance.now();
    };
    const handlePointerMove = (event: PointerEvent) => {
      // Only a mouse hovers: a touchscreen reports the last tapped spot as hovered.
      if (event.pointerType !== "mouse") return;
      const over = isInDock(event.target);
      if (hovering && !over) lastUse = performance.now();
      hovering = over;
    };
    const handlePointerOut = (event: PointerEvent) => {
      // The mouse left the window, e.g. off the bottom edge past the dock.
      if (event.pointerType === "mouse" && event.relatedTarget === null && hovering) {
        hovering = false;
        lastUse = performance.now();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") {
        if (isInDock(event.target)) lastUse = performance.now();
        return;
      }
      close();
      // Back to the layers icon, once it's back.
      requestAnimationFrame(() => document.getElementById(DOCK_BUTTON_ID)?.focus());
    };
    const timer = setInterval(() => {
      if (pressing || hovering) return;
      const idleSince = Math.max(useMapStore.getState().lastTouchAt, lastUse);
      if (performance.now() - idleSince > DOCK_IDLE_CLOSE_MS) close();
    }, 1000);
    // Capture: before the touch does anything else, which it still does.
    const listeners = [
      ["pointerdown", handlePointerDown],
      ["pointerup", handlePointerUp],
      ["pointercancel", handlePointerUp],
      ["pointermove", handlePointerMove],
      ["pointerout", handlePointerOut],
      ["keydown", handleKeyDown],
    ] as const;
    for (const [type, listener] of listeners) {
      window.addEventListener(type, listener as EventListener, true);
    }
    return () => {
      clearInterval(timer);
      for (const [type, listener] of listeners) {
        window.removeEventListener(type, listener as EventListener, true);
      }
    };
  }, [dockOpen]);

  return (
    <Anchor>
      <AnimatePresence>
        {dockOpen && (
          <motion.div
            key="dock"
            initial={FOLDED}
            animate={UNFOLDED}
            exit={FOLDED}
            transition={UNFOLD}
            style={{ transformOrigin: "50% 100%" }}
          >
            <DockBar />
          </motion.div>
        )}
      </AnimatePresence>
    </Anchor>
  );
}

function DockBar() {
  const { t } = useLanguage();
  // The switches that work in this view: on the flat map, no stars or spin.
  const view = useMapStore((s) => s.view);
  const keys = dockKeys(view);
  const restWidth = dockRestWidth(keys.length);
  // Where the finger is along the dock at rest, from its left edge. Infinity: no finger.
  const pointer = useMotionValue(Infinity);
  // The icon whose name is shown.
  const [active, setActive] = useState<number | null>(null);
  const barRef = useRef<HTMLDivElement>(null);
  // How the last press was made, so a touch isn't switched twice (on lifting, then by the click).
  const pointerType = useRef("mouse");

  const rest = () => {
    pointer.set(Infinity);
    setActive(null);
  };

  const follow = (event: PointerEvent) => {
    const bar = barRef.current;
    if (!bar) return;
    const rect = bar.getBoundingClientRect();
    // A finger dragged up off the dock lets it rest.
    if (event.clientY < rect.bottom - REACH_UP_PX) return rest();
    // The dock stays centred while it grows, so its middle is the middle at rest too.
    const x = event.clientX - (rect.left + rect.width / 2) + restWidth / 2;
    pointer.set(x);
    setActive(dockIndexAt(x, keys.length));
  };

  const handlePointerDown = (event: PointerEvent) => {
    pointerType.current = event.pointerType;
    follow(event);
  };

  const handlePointerUp = (event: PointerEvent) => {
    if (event.pointerType === "mouse") return;
    // The touch stays with the icon it started on, so look up the one under the finger now.
    const under = document.elementFromPoint(event.clientX, event.clientY);
    const button = under?.closest<HTMLElement>("[data-dock-key]");
    if (button && barRef.current?.contains(button)) toggle(button.dataset.dockKey as DockKey);
    rest();
  };

  const handleClick = (key: DockKey) => (event: MouseEvent) => {
    // A touch was switched when the finger lifted. A key press (detail 0) always counts.
    if (event.detail !== 0 && pointerType.current !== "mouse") return;
    toggle(key);
  };

  return (
    <Bar
      ref={barRef}
      id={DOCK_ID}
      {...{ [DOCK_ATTRIBUTE]: "" }}
      role="toolbar"
      aria-label={t.dock}
      onPointerDown={handlePointerDown}
      onPointerMove={follow}
      onPointerUp={handlePointerUp}
      onPointerCancel={rest}
      onPointerLeave={(event) => event.pointerType === "mouse" && rest()}
    >
      {keys.map((key, index) => (
        <DockItem
          key={key}
          settingKey={key}
          index={index}
          pointer={pointer}
          active={active === index}
          onClick={handleClick(key)}
        />
      ))}
    </Bar>
  );
}

interface DockItemProps {
  settingKey: DockKey;
  index: number;
  pointer: MotionValue<number>;
  /** Under the finger: its name shows. */
  active: boolean;
  onClick: (event: MouseEvent) => void;
}

function DockItem({ settingKey, index, pointer, active, onClick }: DockItemProps) {
  const { t } = useLanguage();
  const on = useSettingsStore((s) => s[settingKey]);
  const center = dockRestCenter(index);
  const target = useTransform(pointer, (x) => DOCK_ICON_PX * dockScale(x - center));
  const spring = useSpring(target, SPRING);
  const size = REDUCED_MOTION ? target : spring;
  // Grown past the dock's top edge, it turns solid, in its own on or off colour, so
  // the edge doesn't show through. The fill comes in at once and fades out gently.
  const fill = useMotionValue(0);
  useAnimationFrame((_, deltaMs) => {
    const want = dockFillFor(size.get());
    const current = fill.get();
    const next = REDUCED_MOTION ? want : stepDockFill(current, want, deltaMs);
    if (next !== current) fill.set(next);
  });
  const Icon = ICONS[settingKey][on ? "on" : "off"];

  return (
    <Item>
      <Name $shown={active} aria-hidden="true">
        {t.dockActions[settingKey][on ? "on" : "off"]}
      </Name>
      <Button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={t.settingLabels[settingKey]}
        data-dock-key={settingKey}
        style={{ width: size, height: size }}
        onClick={onClick}
      >
        <Fill $on={on} style={{ opacity: fill }} aria-hidden="true" />
        <Icon aria-hidden="true" />
      </Button>
    </Item>
  );
}

/** Holds the dock centred where the layers icon was, so it grows evenly to both sides and its middle stays put. */
const Anchor = styled.div`
  position: fixed;
  left: 50%;
  bottom: ${SCREEN_MARGIN_PX}px;
  transform: translateX(-50%);
`;

const Bar = styled.div`
  box-sizing: border-box;
  display: flex;
  align-items: flex-end;
  gap: ${DOCK_GAP_PX}px;
  /* The height of the dock at rest: magnified icons stand up out of it, as in macOS. */
  height: ${DOCK_ICON_PX + 2 * DOCK_PADDING_PX}px;
  padding: ${DOCK_PADDING_PX}px;
  border: 1px solid ${({ theme }) => theme.colors.glassBorder};
  border-radius: 20px;
  background-color: ${({ theme }) => theme.colors.glass};
  backdrop-filter: blur(8px);
  /* A finger sliding along it magnifies; it never scrolls or zooms the page. */
  touch-action: none;
  user-select: none;
  -webkit-touch-callout: none;
`;

const Item = styled.div`
  position: relative;
  display: flex;
  justify-content: center;
`;

const Button = styled(motion.button)`
  position: relative;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  padding: 0;
  border: 1px solid ${({ theme }) => theme.colors.glassBorder};
  border-radius: 30%;
  /* Off: just the outline on the dock, with the icon dimmed. */
  background-color: transparent;
  color: ${({ theme }) => theme.colors.textMuted};
  cursor: pointer;
  transition:
    background-color 0.15s ease-out,
    color 0.15s ease-out;

  /* On: near-opaque, like the info box, with the icon at full strength. */
  &[aria-checked="true"] {
    background-color: ${({ theme }) => theme.colors.panel};
    color: ${({ theme }) => theme.colors.text};
  }

  /* The icon grows with its button, above the fill. */
  & > svg {
    position: relative;
    width: 50%;
    height: 50%;
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.text};
    outline-offset: 2px;
  }
`;

const layer = css`
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
`;

/**
 * A solid version of the tile's resting look behind the icon, faded in as the tile
 * grows (see DockItem), so the dock's top edge doesn't show through where it stands
 * up past it: dark for a switch that's on, the dock's glass grey for one that's off.
 */
const Fill = styled(motion.span)<{ $on: boolean }>`
  ${layer}
  background-color: ${({ theme, $on }) => ($on ? theme.colors.background : theme.colors.glassSolid)};
`;

/** What a tap does, above the magnified icon (or the focused one). */
const Name = styled.span<{ $shown: boolean }>`
  position: absolute;
  bottom: calc(100% + 10px);
  left: 50%;
  transform: translateX(-50%);
  padding: 6px 12px;
  border-radius: 8px;
  background-color: ${({ theme }) => theme.colors.panel};
  box-shadow: 0 2px 8px ${({ theme }) => theme.colors.shadow};
  color: ${({ theme }) => theme.colors.text};
  font-size: 15px;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.12s ease-out;

  ${({ $shown }) =>
    $shown &&
    css`
      opacity: 1;
    `}

  ${Item}:has(:focus-visible) > & {
    opacity: 1;
  }
`;
