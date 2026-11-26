/*
 * ReloadOnContextLoss: reloads the page when the browser takes the WebGL context away.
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
