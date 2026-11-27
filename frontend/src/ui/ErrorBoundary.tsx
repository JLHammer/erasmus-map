/*
 * ErrorBoundary: catches a render crash anywhere below it, shows nothing in its place
 * and reloads the page (lib/reload.ts).
 *
 * One wraps the whole app (main.tsx), so a crash leaves the dark page background
 * (index.html) and a reload instead of a white page. Another wraps the 3D scene
 * (scene/MapScene.tsx), so the panels stay up until the reload when only the map fails.
 */

import { Component, type ReactNode } from "react";

import { scheduleReload } from "../lib/reload";

interface Props {
  children: ReactNode;
}

interface State {
  failed: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };
  private cancelReload?: () => void;

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch() {
    // React already logs the error to the console.
    this.cancelReload ??= scheduleReload();
  }

  componentWillUnmount() {
    this.cancelReload?.();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
