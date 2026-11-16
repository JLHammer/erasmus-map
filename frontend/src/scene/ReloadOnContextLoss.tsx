/*
 * ReloadOnContextLoss: reloads the page when the browser takes the WebGL context away.
 *
 * A lost context (GPU driver reset, too many contexts, the GPU process crashing)
 * leaves the canvas blank without throwing, so SceneErrorBoundary never sees it.
 * Rebuilding every texture and shader in place isn't worth it for a kiosk:
 * a reload after a few seconds starts everything fresh.
 */

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";

import { scheduleReload } from "../lib/reload";

export function ReloadOnContextLoss() {
  const canvas = useThree((s) => s.gl.domElement);

  useEffect(() => {
    let cancelReload: (() => void) | undefined;
    const onLost = () => {
      cancelReload ??= scheduleReload();
    };

    canvas.addEventListener("webglcontextlost", onLost);
    return () => {
      canvas.removeEventListener("webglcontextlost", onLost);
      cancelReload?.();
    };
  }, [canvas]);

  return null;
}
