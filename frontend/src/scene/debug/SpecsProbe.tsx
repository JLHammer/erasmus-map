/*
 * SpecsProbe: measures how the app runs, for the specs readout in the debug panel
 * (ui/DebugPanel.tsx). Draws nothing.
 *
 * It hooks into R3F's frame loop on both sides of the frame: addEffect runs before
 * the useFrame callbacks and the render, addAfterEffect after them. In between is
 * the frame's JavaScript time (CPU) and, where the browser has the timer extension
 * (EXT_disjoint_timer_query_webgl2), the GPU time of the same commands. That tells
 * whether a slow TV is held back by its processor or its graphics card. The time
 * between frames gives the frame rate, and three.js's renderer.info the draw calls
 * and what's held on the GPU.
 *
 * Every half second it sums up and writes to debugStore, so the readout re-renders
 * twice a second, not every frame. Mounted by DebugScene while the specs switch is
 * on.
 */

import { useEffect } from "react";
import { addAfterEffect, addEffect, useThree } from "@react-three/fiber";

import { useDebugStore } from "../../hooks/store/debugStore";
import { average, summarizeFrames, toMegabytes } from "../../lib/specs";
import type { DeviceSpecs } from "../../types/debug";

/** How often the readout updates. */
const SAMPLE_MS = 500;

/** GPU timings still on their way back. More are skipped, so a stalled GPU can't pile them up. */
const MAX_PENDING_QUERIES = 4;

/** Chrome's own, not in TypeScript's types. */
interface PerformanceWithMemory extends Performance {
  memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
}
/** Chrome's own, not in TypeScript's types. */
interface NavigatorWithMemory extends Navigator {
  deviceMemory?: number;
}

export function SpecsProbe() {
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);

  useEffect(() => {
    const context = gl.getContext() as WebGL2RenderingContext;
    const { setSpecs } = useDebugStore.getState();
    setSpecs({ device: readDevice(context) });
    const gpuTimer = createGpuTimer(context);

    let intervals: number[] = [];
    let cpuTimes: number[] = [];
    let gpuTimes: number[] = [];
    let lastGpuMs: number | null = null;
    let previousFrameAt: number | null = null;
    let frameStartedAt = 0;
    let sampleStartedAt = performance.now();
    let slowFramesTotal = 0;
    let framesTotal = 0;

    const removeBefore = addEffect((timestamp) => {
      frameStartedAt = performance.now();
      if (previousFrameAt !== null) intervals.push(timestamp - previousFrameAt);
      previousFrameAt = timestamp;
      gpuTimer?.begin();
    });

    const removeAfter = addAfterEffect(() => {
      gpuTimer?.end();
      const now = performance.now();
      cpuTimes.push(now - frameStartedAt);
      gpuTimer?.collect(gpuTimes);
      if (now - sampleStartedAt < SAMPLE_MS) return;

      const frames = summarizeFrames(intervals);
      slowFramesTotal += frames.slowFrames;
      framesTotal += intervals.length;
      lastGpuMs = average(gpuTimes) ?? lastGpuMs;
      const { size, viewport } = get();
      const memory = (performance as PerformanceWithMemory).memory;
      const { render, memory: held, programs } = gl.info;

      setSpecs({
        frame: {
          ...frames,
          slowFramesTotal,
          framesTotal,
          cpuMs: average(cpuTimes) ?? 0,
          gpuMs: gpuTimer ? lastGpuMs : null,
          drawCalls: render.calls,
          triangles: render.triangles,
          lines: render.lines,
          points: render.points,
          geometries: held.geometries,
          textures: held.textures,
          shaders: programs?.length ?? 0,
          heapUsedMb: memory ? toMegabytes(memory.usedJSHeapSize) : null,
          heapLimitMb: memory ? toMegabytes(memory.jsHeapSizeLimit) : null,
          uptimeMs: now,
          canvasWidth: size.width,
          canvasHeight: size.height,
          dpr: viewport.dpr,
          bufferWidth: gl.domElement.width,
          bufferHeight: gl.domElement.height,
        },
      });
      intervals = [];
      cpuTimes = [];
      gpuTimes = [];
      sampleStartedAt = now;
    });

    return () => {
      removeBefore();
      removeAfter();
      gpuTimer?.dispose();
      setSpecs({ frame: null });
    };
  }, [gl, get]);

  return null;
}

function readDevice(context: WebGL2RenderingContext): DeviceSpecs {
  // The real graphics card's name. Chrome also gives it as RENDERER, other browsers a vaguer one.
  const rendererInfo = context.getExtension("WEBGL_debug_renderer_info");
  return {
    gpu: String(
      context.getParameter(rendererInfo ? rendererInfo.UNMASKED_RENDERER_WEBGL : context.RENDERER),
    ),
    webgl: String(context.getParameter(context.VERSION)),
    maxTextureSize: context.getParameter(context.MAX_TEXTURE_SIZE),
    screenWidth: screen.width,
    screenHeight: screen.height,
    screenDpr: devicePixelRatio,
    cpuCores: navigator.hardwareConcurrency || null,
    memoryGb: (navigator as NavigatorWithMemory).deviceMemory ?? null,
  };
}

/**
 * Times the GPU's work between begin() and end(). The result comes back a frame or
 * more later, so collect() picks up whatever has finished. null without the
 * extension (e.g. Safari, or Firefox by default).
 */
function createGpuTimer(context: WebGL2RenderingContext) {
  const ext = context.getExtension("EXT_disjoint_timer_query_webgl2") as {
    TIME_ELAPSED_EXT: number;
    GPU_DISJOINT_EXT: number;
  } | null;
  if (!ext) return null;

  const pending: WebGLQuery[] = [];
  let active: WebGLQuery | null = null;

  return {
    begin() {
      if (active || pending.length >= MAX_PENDING_QUERIES) return;
      active = context.createQuery();
      context.beginQuery(ext.TIME_ELAPSED_EXT, active);
    },
    end() {
      if (!active) return;
      context.endQuery(ext.TIME_ELAPSED_EXT);
      pending.push(active);
      active = null;
    },
    /** Adds the finished timings, in ms, to `out`. */
    collect(out: number[]) {
      // Something like a clock change spoils the timings in flight: dropped, not shown.
      const disjoint = context.getParameter(ext.GPU_DISJOINT_EXT);
      for (const query of [...pending]) {
        if (!context.getQueryParameter(query, context.QUERY_RESULT_AVAILABLE)) break;
        pending.shift();
        if (!disjoint) out.push(context.getQueryParameter(query, context.QUERY_RESULT) / 1e6);
        context.deleteQuery(query);
      }
    },
    dispose() {
      if (active) context.endQuery(ext.TIME_ELAPSED_EXT);
      for (const query of [...pending, active]) if (query) context.deleteQuery(query);
    },
  };
}
