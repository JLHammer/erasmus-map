/*
 * SceneErrorBoundary: catches a crash anywhere in the 3D scene and reloads the page.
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
