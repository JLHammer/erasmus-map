/*
 * Dock: a column of switches for the settings people reach for most, one dock on each
 * side, centred on the left and right edges: the map's layers on the right (`place:
 * "rightDock"` in lib/settings.ts), the rest on the left ("leftDock"). The two work
 * the same way, mirrored. Each is folded away into its icon (DockButton), so the
 * screen stays calm for passers-by: a tap on the icon opens the dock in its place.
 */

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentType,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { Flag, Globe, MapPin, Moon, Rotate3d, Star, Sun, Tag, Waves } from "lucide-react";
import {
  AnimatePresence,
  motion,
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
  DOCK_GAP_PX,
  DOCK_ICON_PX,
  DOCK_IDLE_CLOSE_MS,
  DOCK_MAX_SCALE,
  DOCK_PADDING_PX,
  dockButtonId,
  dockId,
  dockIndexAt,
  dockRestCenter,
  dockRestLength,
  dockScale,
  INSTANT_TRANSITION,
} from "../lib/dock";
import { besideNewsDrawer } from "../lib/newsDrawer";
import { KEEP_CLEAR_ATTRIBUTE, SCREEN_MARGIN_PX } from "../lib/placement";
import { dockKeys, isMotionOnly, type DockKey } from "../lib/settings";
import { focusRing } from "../styles/focusRing";
import type { DockSide } from "../types/settings";

/** A dock unfolds out of its icon: growing from the middle of its edge against the screen's. */
const UNFOLD = { duration: 0.2, ease: "easeOut" as const };
const FOLDED = { opacity: 0, scale: 0.5 };
const UNFOLDED = { opacity: 1, scale: 1 };

type Icon = ComponentType<{ "aria-hidden"?: "true" }>;

/** Each switch's icon, the same on and off: the tile and its colours show the state. */
const ICONS: Record<DockKey, Icon> = {
  idleSpin: Rotate3d,
  graticule: Globe,
  pins: MapPin,
  borders: Flag,
  coastlines: Waves,
  labels: Tag,
  stars: Star,
  sun: Sun,
  moon: Moon,
};

/**
 * How far in from the dock's outer edge a finger still magnifies: the inner edge of the
 * biggest icon.
 */
const REACH_IN_PX = DOCK_ICON_PX * DOCK_MAX_SCALE + 2 * DOCK_PADDING_PX;

/** Quick to follow the finger, with a little give, like the macOS Dock. */
const SPRING = { stiffness: 500, damping: 32, mass: 0.6 };

/** How long a disabled switch's explanation stays up after a tap. */
const EXPLAIN_MS = 4000;

/** Returns false for a disabled switch, which it leaves alone. */
const toggle = (key: DockKey) => {
  const s = useSettingsStore.getState();
  if (s.reduceMotion && isMotionOnly(key)) return false;
  s.setSetting(key, !s[key]);
  return true;
};

/** On either dock or either icon: a touch there leaves both docks open. */
const isInDock = (target: EventTarget | null) =>
  target instanceof Element && target.closest(`[${DOCK_ATTRIBUTE}]`) !== null;

export function Dock({ side }: { side: DockSide }) {
  const dockOpen = useMapStore((s) => s.docksOpen[side]);
  const reduceMotion = useSettingsStore((s) => s.reduceMotion);
  // The switches that work in this view: on the flat map, no stars or spin.
  const view = useMapStore((s) => s.view);
  const keys = dockKeys(side, view);
  const empty = keys.length === 0;

  // A dock left with nothing in it (the left one on the flat map) closes.
  useEffect(() => {
    if (dockOpen && empty) useMapStore.getState().setDockOpen(side, false);
  }, [dockOpen, empty, side]);

  // While it's open: a touch outside both docks closes it, and so do Escape and being left alone.
  useEffect(() => {
    if (!dockOpen) return;
    const close = () => useMapStore.getState().setDockOpen(side, false);
    // performance.now() of the last use of either dock, which doesn't count as a touch on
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
      // The mouse left the window, e.g. off the side edge past a dock.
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
      const focusWasHere =
        event.target instanceof Element && event.target.closest(`#${dockId(side)}`) !== null;
      close();
      // From this dock, back to its icon, once it's back.
      if (focusWasHere) {
        requestAnimationFrame(() => document.getElementById(dockButtonId(side))?.focus());
      }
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
  }, [dockOpen, side]);

  return (
    <Anchor $side={side}>
      <AnimatePresence>
        {dockOpen && !empty && (
          <motion.div
            key="dock"
            initial={FOLDED}
            animate={UNFOLDED}
            exit={FOLDED}
            transition={reduceMotion ? INSTANT_TRANSITION : UNFOLD}
            style={{ transformOrigin: side === "right" ? "100% 50%" : "0% 50%" }}
          >
            <DockBar side={side} keys={keys} />
          </motion.div>
        )}
      </AnimatePresence>
    </Anchor>
  );
}

function DockBar({ side, keys }: { side: DockSide; keys: readonly DockKey[] }) {
  const { t } = useLanguage();
  const restLength = dockRestLength(keys.length);
  // Where the finger is along the dock at rest, from its top end. Infinity: no finger.
  const pointer = useMotionValue(Infinity);
  // The icon whose name is shown.
  const [active, setActive] = useState<number | null>(null);
  // The disabled switch that was just tapped, while its explanation stays up.
  const [explained, setExplained] = useState<DockKey | null>(null);
  useEffect(() => {
    if (!explained) return;
    const timer = setTimeout(() => setExplained(null), EXPLAIN_MS);
    return () => clearTimeout(timer);
  }, [explained]);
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
    // A finger dragged off the dock towards the middle of the screen lets it rest.
    const inFromEdge = side === "right" ? rect.right - event.clientX : event.clientX - rect.left;
    if (inFromEdge > REACH_IN_PX) return rest();
    // The dock stays centred while it grows, so its middle is the middle at rest too.
    const along = event.clientY - (rect.top + rect.height / 2) + restLength / 2;
    pointer.set(along);
    setActive(dockIndexAt(along, keys.length));
  };

  const handlePointerDown = (event: PointerEvent) => {
    pointerType.current = event.pointerType;
    setExplained(null);
    follow(event);
  };

  const switchOrExplain = (key: DockKey) => {
    if (!toggle(key)) setExplained(key);
  };

  const handlePointerUp = (event: PointerEvent) => {
    if (event.pointerType === "mouse") return;
    // The touch stays with the icon it started on, so look up the one under the finger now.
    const under = document.elementFromPoint(event.clientX, event.clientY);
    const button = under?.closest<HTMLElement>("[data-dock-key]");
    if (button && barRef.current?.contains(button)) {
      switchOrExplain(button.dataset.dockKey as DockKey);
    }
    rest();
  };

  const handleClick = (key: DockKey) => (event: MouseEvent) => {
    // A touch was switched when the finger lifted. A key press (detail 0) always counts.
    if (event.detail !== 0 && pointerType.current !== "mouse") return;
    switchOrExplain(key);
  };

  return (
    <Bar
      ref={barRef}
      id={dockId(side)}
      $side={side}
      {...{ [DOCK_ATTRIBUTE]: side, [KEEP_CLEAR_ATTRIBUTE]: "" }}
      role="toolbar"
      aria-orientation="vertical"
      aria-label={t.docks[side]}
      onPointerDown={handlePointerDown}
      onPointerMove={follow}
      onPointerUp={handlePointerUp}
      onPointerCancel={rest}
      onPointerLeave={(event) => event.pointerType === "mouse" && rest()}
    >
      {keys.map((key, index) => (
        <DockItem
          key={key}
          side={side}
          settingKey={key}
          index={index}
          pointer={pointer}
          active={active === index || explained === key}
          onClick={handleClick(key)}
        />
      ))}
    </Bar>
  );
}

interface DockItemProps {
  side: DockSide;
  settingKey: DockKey;
  index: number;
  pointer: MotionValue<number>;
  /** Under the finger, or disabled and just tapped: its name shows. */
  active: boolean;
  onClick: (event: MouseEvent) => void;
}

function DockItem({ side, settingKey, index, pointer, active, onClick }: DockItemProps) {
  const { t } = useLanguage();
  const setting = useSettingsStore((s) => s[settingKey]);
  const reduceMotion = useSettingsStore((s) => s.reduceMotion);
  // The setting keeps its value, but a disabled switch shows what's happening: off.
  const explanation = reduceMotion && isMotionOnly(settingKey) && t.dockNeedsMotion[settingKey];
  const on = setting && !explanation;
  const nameId = useId();
  const center = dockRestCenter(index);
  const target = useTransform(pointer, (x) => DOCK_ICON_PX * dockScale(x - center));
  const spring = useSpring(target, SPRING);
  const size = reduceMotion ? DOCK_ICON_PX : spring;
  const Icon = ICONS[settingKey];

  return (
    <Item>
      <Name id={nameId} $side={side} $shown={active} $long={!!explanation} aria-hidden="true">
        {explanation || t.dockActions[settingKey][on ? "on" : "off"]}
      </Name>
      <Button
        type="button"
        role="switch"
        aria-checked={on}
        aria-disabled={!!explanation}
        aria-label={t.settingLabels[settingKey]}
        aria-describedby={explanation ? nameId : undefined}
        data-dock-key={settingKey}
        style={{ width: size, height: size }}
        onClick={onClick}
      >
        <Icon aria-hidden="true" />
      </Button>
    </Item>
  );
}

/**
 * Holds the dock centred on its edge where its icon was, so it grows evenly up and down
 * and its middle stays put. The left one sits beside the news drawer while that's open.
 */
const Anchor = styled.div<{ $side: DockSide }>`
  position: fixed;
  top: 50%;
  ${({ $side }) =>
    $side === "left"
      ? `left: ${besideNewsDrawer(SCREEN_MARGIN_PX)};`
      : `right: ${SCREEN_MARGIN_PX}px;`}
  transform: translateY(-50%);
`;

const Bar = styled.div<{ $side: DockSide }>`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  /* Against the screen's edge: magnified icons stand out of it towards the middle, as in macOS. */
  align-items: ${({ $side }) => ($side === "right" ? "flex-end" : "flex-start")};
  gap: ${DOCK_GAP_PX}px;
  /* The width of the dock at rest. */
  width: ${DOCK_ICON_PX + 2 * DOCK_PADDING_PX}px;
  padding: ${DOCK_PADDING_PX}px;
  border: 1px solid ${({ theme }) => theme.colors.glassBorder};
  border-radius: ${({ theme }) => theme.radiusPx.dock}px;
  background-color: ${({ theme }) => theme.colors.glass};
  backdrop-filter: blur(${({ theme }) => theme.blurPx.glass}px);
  /* A finger sliding along it magnifies; it never scrolls or zooms the page. */
  touch-action: none;
  user-select: none;
  -webkit-touch-callout: none;
`;

const Item = styled.div`
  position: relative;
  display: flex;
  align-items: center;
`;

const Button = styled(motion.button)`
  position: relative;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  padding: 0;
  border: 1px solid ${({ theme }) => theme.colors.glassBorder};
  border-radius: ${({ theme }) => theme.radiusPercent.dockIcon}%;
  /* Off: the dock's glass grey as a solid colour, with the icon dimmed. */
  background-color: ${({ theme }) => theme.colors.glassSolid};
  color: ${({ theme }) => theme.colors.textMuted};
  cursor: pointer;
  transition:
    background-color 0.15s ease-out,
    color 0.15s ease-out;

  /* On: solid and dark, with the icon at full strength. */
  &[aria-checked="true"] {
    background-color: ${({ theme }) => theme.colors.background};
    color: ${({ theme }) => theme.colors.text};
  }

  &[aria-disabled="true"] {
    color: ${({ theme }) => theme.colors.disabled};
    cursor: not-allowed;
  }

  /* The icon grows with its button. */
  & > svg {
    width: 50%;
    height: 50%;
  }

  ${focusRing()}
`;

/**
 * What a tap does, or why it does nothing, beside the magnified icon (or the focused
 * one), on the side towards the middle of the screen.
 */
const Name = styled.span<{ $side: DockSide; $shown: boolean; $long: boolean }>`
  position: absolute;
  top: 50%;
  ${({ $side }) => $side}: calc(100% + 10px);
  transform: translateY(-50%);
  padding: 6px 12px;
  border-radius: ${({ theme }) => theme.radiusPx.card}px;
  background-color: ${({ theme }) => theme.colors.panel};
  box-shadow: 0 2px 8px ${({ theme }) => theme.colors.shadow};
  color: ${({ theme }) => theme.colors.text};
  font-size: ${({ theme }) => theme.fontSizePx.body}px;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.12s ease-out;

  /* An explanation wraps. */
  ${({ $long }) =>
    $long &&
    css`
      width: max-content;
      max-width: 260px;
      white-space: normal;
      text-wrap: balance;
    `}

  ${({ $shown }) =>
    $shown &&
    css`
      opacity: 1;
    `}

  ${Item}:has(:focus-visible) > & {
    opacity: 1;
  }
`;
