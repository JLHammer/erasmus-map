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
    const handleContextLost = () => {
      cancelReload ??= scheduleReload();
    };

    canvas.addEventListener("webglcontextlost", handleContextLost);
    return () => {
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      cancelReload?.();
    };
  }, [canvas]);

  return null;
}
