/*
 * DebugPanel: shown at the bottom of the screen, in the middle, while debug mode is
 * on (the bug button, DebugButton). A switch for each debug tool along its top, and
 * below them the specs readout while that one is on: how the app runs on this
 * screen, to see what the kiosk's TV can take.
 *
 * The numbers come from the probe in the scene (scene/debug/SpecsProbe.tsx), twice a
 * second, through debugStore. The labels are in i18n/strings.ts, and the numbers are
 * shown in the language's locale.
 *
 * Only in builds with the debug tools (__DEBUG_TOOLS__ in vite.config.ts): App
 * loads it lazily. Like the other panels it counts touches, so background
 * refetches wait while it's used.
 */

import { useId, type PointerEvent } from "react";
import styled from "styled-components";

import { useDebugStore, type DebugTool } from "../hooks/store/debugStore";
import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import { formatUptime } from "../lib/specs";
import { Panel, Scroller } from "./Panel";
import { DOCKED_PANEL_TOP_PX } from "./panelStyles";

/** For the bug button's aria-controls. */
export const DEBUG_PANEL_ID = "debug-panel";

/** The switches along the top, in this order. */
const TOOLS: readonly DebugTool[] = ["specs", "antimeridian"];

const handlePointerDown = (event: PointerEvent) =>
  useMapStore.getState().touchStart(event.timeStamp);
const handlePointerUp = (event: PointerEvent) => useMapStore.getState().touchEnd(event.timeStamp);

export function DebugPanel() {
  const on = useDebugStore((s) => s.on);
  const showSpecs = useDebugStore((s) => s.specs);
  const { t } = useLanguage();
  const titleId = useId();

  if (!on) return null;

  return (
    <Box
      as="aside"
      id={DEBUG_PANEL_ID}
      aria-labelledby={titleId}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <Header>
        <Title id={titleId}>{t.debug.mode}</Title>
        {TOOLS.map((tool) => (
          <ToolSwitch key={tool} tool={tool} />
        ))}
      </Header>
      {showSpecs && (
        <Scroller>
          <Specs />
        </Scroller>
      )}
    </Box>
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

/** The readout. "…" until the probe's first numbers, half a second after it starts. */
function Specs() {
  const frame = useDebugStore((s) => s.frame);
  const device = useDebugStore((s) => s.device);
  const { locale, t } = useLanguage();
  const s = t.debug;

  const number = (value: number, decimals = 0) =>
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(value);
  const orNotAvailable = (value: number | null, show: (value: number) => string) =>
    value === null ? s.notAvailable : show(value);
  const size = (width: number, height: number) => `${number(width)} × ${number(height)}`;
  const share = (part: number, whole: number) =>
    new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 }).format(
      whole > 0 ? part / whole : 0,
    );

  // A row's value is null or undefined until the probe has measured it.
  const groups: { title: string; rows: [string, string | null | undefined][] }[] = [
    {
      title: s.performance,
      rows: [
        [s.fps, frame && number(frame.fps)],
        [
          s.frameTime,
          frame && s.frameTimeValue(number(frame.frameMs, 1), number(frame.worstFrameMs, 1)),
        ],
        [
          s.slowFrames,
          frame &&
            `${number(frame.slowFramesTotal)} (${share(frame.slowFramesTotal, frame.framesTotal)})`,
        ],
        [s.cpuTime, frame && `${number(frame.cpuMs, 1)} ms`],
        [s.gpuTime, frame && orNotAvailable(frame.gpuMs, (ms) => `${number(ms, 1)} ms`)],
        [
          s.jsMemory,
          frame &&
            orNotAvailable(
              frame.heapUsedMb,
              (used) => `${number(used)} / ${number(frame.heapLimitMb ?? 0)} MB`,
            ),
        ],
        [s.uptime, frame && formatUptime(frame.uptimeMs)],
      ],
    },
    {
      title: s.rendering,
      rows: [
        [s.drawCalls, frame && number(frame.drawCalls)],
        [s.triangles, frame && number(frame.triangles)],
        [s.linesAndPoints, frame && `${number(frame.lines)} / ${number(frame.points)}`],
        [
          s.heldOnGpu,
          frame &&
            `${number(frame.geometries)} / ${number(frame.textures)} / ${number(frame.shaders)}`,
        ],
        [
          s.canvas,
          frame &&
            `${size(frame.canvasWidth, frame.canvasHeight)} × ${number(frame.dpr, 2)} = ${size(frame.bufferWidth, frame.bufferHeight)} px`,
        ],
      ],
    },
    {
      title: s.device,
      rows: [
        [
          s.screen,
          device &&
            `${size(device.screenWidth, device.screenHeight)} × ${number(device.screenDpr, 2)}`,
        ],
        [s.graphicsCard, device?.gpu],
        ["WebGL", device?.webgl],
        [s.maxTextureSize, device && `${number(device.maxTextureSize)} px`],
        [
          s.coresAndMemory,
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

const Box = styled(Panel)`
  position: fixed;
  left: 50%;
  bottom: ${SCREEN_MARGIN_PX}px;
  width: min(440px, calc(100vw - 32px));
  /* Stays below the buttons along the top edge. */
  max-height: calc(100dvh - ${DOCKED_PANEL_TOP_PX + SCREEN_MARGIN_PX}px);
  transform: translateX(-50%);
`;

const Header = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
`;

const Title = styled.h2`
  flex: 1;
  font-size: 16px;
`;

const Pill = styled.button<{ $on: boolean }>`
  min-height: 36px;
  padding: 0 14px;
  border: 1px solid ${({ theme }) => theme.colors.glassBorder};
  border-radius: 999px;
  background-color: ${({ theme, $on }) => ($on ? theme.colors.text : theme.colors.glass)};
  color: ${({ theme, $on }) => ($on ? theme.colors.background : theme.colors.text)};
  font-size: 14px;
  font-weight: 600;
  transition:
    background-color 0.15s ease-out,
    color 0.15s ease-out,
    transform 0.1s ease-out;

  &:active {
    transform: scale(0.95);
  }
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
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
`;

const Rows = styled.dl`
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 13px;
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
