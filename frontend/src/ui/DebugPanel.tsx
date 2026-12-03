/*
 * DebugPanel: shown on the right-hand side while debug mode is on
 * (the bug button, DebugButton). Its heading at the top, and below it a switch for
 * each debug tool. Below them a legend for each overlay that's on (map seams, tap
 * targets, name boxes), the map brightness slider while its switch is on
 * (lib/mapBrightness.ts), and while the specs are on, the specs readout: how the app
 * runs on this screen, to see what the kiosk's TV can handle.
 *
 * Only in builds with the debug tools (__DEBUG_TOOLS__ in vite.config.ts): App
 * loads it lazily.
 */

import { useId, type ReactNode } from "react";
import styled from "styled-components";

import { useDebugStore } from "../hooks/store/debugStore";
import { isRightSideTaken, useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import {
  DASH_PX,
  MERIDIAN_WIDTH_PX,
  SEAM_WIDTH_PX,
  TAP_TARGET_FILL_OPACITY,
} from "../lib/debugOverlays";
import { MAP_BRIGHTNESS_SLIDER } from "../lib/mapBrightness";
import { panelTouchHandlers } from "../lib/panelTouch";
import { PANEL_BOTTOM_PX, PANEL_TOP_PX, SCREEN_MARGIN_PX } from "../lib/placement";
import { formatUptime } from "../lib/specs";
import { pillButton } from "../styles/pillButton";
import { rangeSlider } from "../styles/rangeSlider";
import { theme } from "../styles/theme";
import { upperCaseHeading } from "../styles/upperCaseHeading";
import type { DebugTool, NameBox } from "../types/debug";
import { Panel, Scroller } from "./Panel";

/** For the bug button's aria-controls. */
export const DEBUG_PANEL_ID = "debug-panel";

/**
 * The switches under the heading, in this order. Ordered by width, not by kind: three to
 * a row, in Danish and in English alike, so the two rows come out about as wide. Each
 * pill then grows a little (Pill) to fill its row. Check the rows again when adding one.
 */
const TOOLS: readonly DebugTool[] = [
  "specs",
  "mapSeams",
  "mapBrightness",
  "tapTargets",
  "nameBoxes",
  "pauseIdleReset",
];

export function DebugPanel() {
  const on = useDebugStore((s) => s.on);
  const rightSideTaken = useMapStore(isRightSideTaken);
  const showSpecs = useDebugStore((s) => s.specs);
  const showMapBrightness = useDebugStore((s) => s.mapBrightness);
  const { t } = useLanguage();
  const titleId = useId();

  if (!on || rightSideTaken) return null;

  return (
    <Frame as="aside" id={DEBUG_PANEL_ID} aria-labelledby={titleId} {...panelTouchHandlers}>
      <Header>
        <Title id={titleId}>{t.debug.mode}</Title>
        <Tools>
          {TOOLS.map((tool) => (
            <ToolSwitch key={tool} tool={tool} />
          ))}
        </Tools>
      </Header>
      <Legends />
      {showMapBrightness && <MapBrightness />}
      {showSpecs && (
        <Scroller>
          <Specs />
        </Scroller>
      )}
    </Frame>
  );
}

function ToolSwitch({ tool }: { tool: DebugTool }) {
  const on = useDebugStore((s) => s[tool]);
  const toggleTool = useDebugStore((s) => s.toggleTool);
  const { t } = useLanguage();

  return (
    <Pill type="button" aria-pressed={on} $on={on} onClick={() => toggleTool(tool)}>
      {t.debug.tools[tool]}
    </Pill>
  );
}

/**
 * A legend sample's width: a dash, a gap and a dash, so the dashed sample reads as
 * dashed. Every legend's samples are this wide, so their texts line up.
 */
const SAMPLE_WIDTH_PX = 3 * DASH_PX;
const SAMPLE_HEIGHT_PX = 16;

/** One sample in a legend, drawn in SVG. */
function Sample({ children }: { children: ReactNode }) {
  return (
    <svg
      width={SAMPLE_WIDTH_PX}
      height={SAMPLE_HEIGHT_PX}
      viewBox={`0 0 ${SAMPLE_WIDTH_PX} ${SAMPLE_HEIGHT_PX}`}
      aria-hidden
    >
      {children}
    </svg>
  );
}

/** The legends for the overlays that are on, in the order of their switches. */
function Legends() {
  const mapSeams = useDebugStore((s) => s.mapSeams);
  const tapTargets = useDebugStore((s) => s.tapTargets);
  const nameBoxes = useDebugStore((s) => s.nameBoxes);
  const { t } = useLanguage();
  const legends: { tool: DebugTool; items: { sample: ReactNode; text: string }[] }[] = [];

  // Full and dashed lines, drawn like the overlay's, but in the panel's own text colour:
  // each line's colour is told by its name beside it on the map.
  if (mapSeams) {
    const line = (width: number, dashed: boolean) => (
      <line
        x1={0}
        x2={SAMPLE_WIDTH_PX}
        y1={SAMPLE_HEIGHT_PX / 2}
        y2={SAMPLE_HEIGHT_PX / 2}
        stroke="currentColor"
        strokeWidth={width}
        strokeDasharray={dashed ? DASH_PX : undefined}
      />
    );
    legends.push({
      tool: "mapSeams",
      items: [
        { sample: line(SEAM_WIDTH_PX, false), text: t.debug.seamLegend.seam },
        { sample: line(MERIDIAN_WIDTH_PX, true), text: t.debug.seamLegend.meridian },
      ],
    });
  }

  // Here the colours carry the meaning, so the samples have them.
  if (tapTargets) {
    const color = theme.colors.debug.tapTarget;
    const disc = (
      <circle
        cx={SAMPLE_WIDTH_PX / 2}
        cy={SAMPLE_HEIGHT_PX / 2}
        r={SAMPLE_HEIGHT_PX / 2 - 1}
        fill={color}
        fillOpacity={TAP_TARGET_FILL_OPACITY}
        stroke={color}
      />
    );
    legends.push({ tool: "tapTargets", items: [{ sample: disc, text: t.debug.tapTargetLegend }] });
  }

  if (nameBoxes) {
    const kinds: NameBox["kind"][] = ["ui", "marker", "placed", "leftOut"];
    const boxColors: Record<NameBox["kind"], string> = {
      ui: theme.colors.debug.nameUi,
      marker: theme.colors.debug.nameMarker,
      placed: theme.colors.debug.namePlaced,
      leftOut: theme.colors.debug.nameLeftOut,
    };
    legends.push({
      tool: "nameBoxes",
      items: kinds.map((kind) => ({
        sample: (
          <rect
            x={4.5}
            y={2.5}
            width={SAMPLE_WIDTH_PX - 9}
            height={SAMPLE_HEIGHT_PX - 5}
            fill="none"
            stroke={boxColors[kind]}
          />
        ),
        text: t.debug.nameBoxLegend[kind],
      })),
    });
  }

  return legends.map(({ tool, items }) => (
    <Legend key={tool} aria-label={t.debug.tools[tool]}>
      {items.map(({ sample, text }) => (
        <LegendItem key={text}>
          <Sample>{sample}</Sample>
          {text}
        </LegendItem>
      ))}
    </Legend>
  ));
}

/**
 * The map brightness slider, and Reset back to the map's own look (MAP_BRIGHTNESS). The
 * switch above compares: on draws this brightness, off the map's own look.
 */
function MapBrightness() {
  const value = useDebugStore((s) => s.mapBrightnessValue);
  const setMapBrightnessValue = useDebugStore((s) => s.setMapBrightnessValue);
  const resetMapBrightnessValue = useDebugStore((s) => s.resetMapBrightnessValue);
  const { locale, t } = useLanguage();
  const id = useId();
  const text = new Intl.NumberFormat(locale, { style: "percent" }).format(value);

  return (
    <SliderGroup aria-label={t.debug.tools.mapBrightness}>
      <SliderField>
        <SliderLine>
          <label htmlFor={id}>{t.debug.mapBrightness.slider}</label>
          <SliderValue>{text}</SliderValue>
        </SliderLine>
        <Range
          id={id}
          type="range"
          {...MAP_BRIGHTNESS_SLIDER}
          value={value}
          aria-valuetext={text}
          onChange={(event) => setMapBrightnessValue(Number(event.target.value))}
        />
      </SliderField>
      <ResetPill type="button" onClick={resetMapBrightnessValue}>
        {t.debug.mapBrightness.reset}
      </ResetPill>
    </SliderGroup>
  );
}

/** The readout. "…" until the probe's first numbers, half a second after it starts. */
function Specs() {
  const frame = useDebugStore((s) => s.frame);
  const device = useDebugStore((s) => s.device);
  const { locale, t } = useLanguage();
  const debugText = t.debug;

  const number = (value: number, decimals = 0) =>
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(value);
  const orNotAvailable = (value: number | null, show: (value: number) => string) =>
    value === null ? debugText.notAvailable : show(value);
  const size = (width: number, height: number) => `${number(width)} × ${number(height)}`;
  const share = (part: number, whole: number) =>
    new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 }).format(
      whole > 0 ? part / whole : 0,
    );

  // A row's value is null or undefined until the probe has measured it.
  const groups: { title: string; rows: [string, string | null | undefined][] }[] = [
    {
      title: debugText.performance,
      rows: [
        [debugText.fps, frame && number(frame.fps)],
        [
          debugText.frameTime,
          frame &&
            debugText.frameTimeValue(number(frame.frameMs, 1), number(frame.worstFrameMs, 1)),
        ],
        [
          debugText.slowFrames,
          frame &&
            `${number(frame.slowFramesTotal)} (${share(frame.slowFramesTotal, frame.framesTotal)})`,
        ],
        [debugText.cpuTime, frame && `${number(frame.cpuMs, 1)} ms`],
        [debugText.gpuTime, frame && orNotAvailable(frame.gpuMs, (ms) => `${number(ms, 1)} ms`)],
        [
          debugText.jsMemory,
          frame &&
            orNotAvailable(
              frame.heapUsedMb,
              (used) => `${number(used)} / ${number(frame.heapLimitMb ?? 0)} MB`,
            ),
        ],
        [debugText.uptime, frame && formatUptime(frame.uptimeMs)],
      ],
    },
    {
      title: debugText.rendering,
      rows: [
        [debugText.drawCalls, frame && number(frame.drawCalls)],
        [debugText.triangles, frame && number(frame.triangles)],
        [debugText.linesAndPoints, frame && `${number(frame.lines)} / ${number(frame.points)}`],
        [
          debugText.heldOnGpu,
          frame &&
            `${number(frame.geometries)} / ${number(frame.textures)} / ${number(frame.shaders)}`,
        ],
        [
          debugText.canvas,
          frame &&
            `${size(frame.canvasWidth, frame.canvasHeight)} × ${number(frame.dpr, 2)} = ${size(frame.bufferWidth, frame.bufferHeight)} px`,
        ],
      ],
    },
    {
      title: debugText.device,
      rows: [
        [
          debugText.screen,
          device &&
            `${size(device.screenWidth, device.screenHeight)} × ${number(device.screenDpr, 2)}`,
        ],
        [debugText.graphicsCard, device?.gpu],
        ["WebGL", device?.webgl],
        [debugText.maxTextureSize, device && `${number(device.maxTextureSize)} px`],
        [
          debugText.coresAndMemory,
          device &&
            `${orNotAvailable(device.cpuCores, number)} / ${orNotAvailable(device.memoryGb, (gb) => `${number(gb)} GB`)}`,
        ],
      ],
    },
  ];

  return (
    <Groups>
      {groups.map(({ title, rows }) => (
        <section key={title}>
          <GroupTitle>{title}</GroupTitle>
          <Rows>
            {rows.map(([label, value]) => (
              <Row key={label}>
                <dt>{label}</dt>
                <dd>{value ?? "…"}</dd>
              </Row>
            ))}
          </Rows>
        </section>
      ))}
    </Groups>
  );
}

const Frame = styled(Panel)`
  position: fixed;
  /* At the top of the column, so the switches stay put when the specs are switched off. */
  top: ${PANEL_TOP_PX}px;
  right: ${SCREEN_MARGIN_PX}px;
  /* Stays above the bug button and the gear. */
  max-height: calc(100dvh - ${PANEL_TOP_PX + PANEL_BOTTOM_PX}px);
`;

/** The heading on its own line at the top, with the switches below it. */
const Header = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 16px;
`;

const Tools = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
`;

const Title = styled.h2`
  font-size: ${({ theme }) => theme.fontSizePx.subheading}px;
`;

const Pill = styled.button<{ $on: boolean }>`
  ${pillButton}
  /* Shares out what's left of its row, so every row of switches is filled. */
  flex-grow: 1;
  min-height: 36px;
  padding: 0 14px;
  background-color: ${({ theme, $on }) => ($on ? theme.colors.text : theme.colors.glass)};
  color: ${({ theme, $on }) => ($on ? theme.colors.background : theme.colors.text)};
  font-size: ${({ theme }) => theme.fontSizePx.detail}px;
`;

const Legend = styled.ul`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 0 16px 12px;
  font-size: ${({ theme }) => theme.fontSizePx.small}px;
`;

const LegendItem = styled.li`
  display: flex;
  align-items: center;
  gap: 10px;

  svg {
    flex: none;
  }
`;

const SliderGroup = styled.section`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 0 16px 12px;
`;

const SliderField = styled.div`
  display: flex;
  flex-direction: column;
  font-size: ${({ theme }) => theme.fontSizePx.small}px;
`;

const SliderLine = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 16px;
`;

const SliderValue = styled.span`
  color: ${({ theme }) => theme.colors.textMuted};
  font-variant-numeric: tabular-nums;
`;

const Range = styled.input`
  ${rangeSlider}
  margin: 0;
`;

const ResetPill = styled.button`
  ${pillButton}
  align-self: flex-start;
  min-height: 36px;
  padding: 0 14px;
  background-color: ${({ theme }) => theme.colors.glass};
  color: ${({ theme }) => theme.colors.text};
  font-size: ${({ theme }) => theme.fontSizePx.detail}px;
`;

const Groups = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 0 16px 16px;
`;

const GroupTitle = styled.h3`
  margin-bottom: 4px;
  padding-top: 8px;
  border-top: 1px solid ${({ theme }) => theme.colors.glassBorder};
  ${upperCaseHeading}
  font-size: ${({ theme }) => theme.fontSizePx.caption}px;
`;

const Rows = styled.dl`
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: ${({ theme }) => theme.fontSizePx.small}px;
`;

const Row = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 16px;

  dt {
    flex: none;
    color: ${({ theme }) => theme.colors.textMuted};
  }

  dd {
    font-variant-numeric: tabular-nums;
    text-align: right;
    overflow-wrap: anywhere;
  }
`;
