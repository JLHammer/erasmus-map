/*
 * SceneErrorBoundary: catches a crash anywhere in the 3D scene and reloads the page.
 *
 * R3F passes errors from inside the Canvas (a failed texture load, a shader error,
 * a renderer that can't start) up to the React tree around it, so this boundary
 * wraps the Canvas. The kiosk runs unattended, so instead of a message it shows
 * the empty background for a few seconds and then reloads.
 */

import { Component, type ReactNode } from "react";

import { scheduleReload } from "../lib/reload";

interface Props {
  children: ReactNode;
}

interface State {
  failed: boolean;
}

export class SceneErrorBoundary extends Component<Props, State> {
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
