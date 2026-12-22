"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = {
  /** Shown instead of the children once they throw. */
  fallback: ReactNode;
  children: ReactNode;
  /** Called with the error, for logging. */
  onError?: (error: unknown, info: ErrorInfo) => void;
};

type State = { failed: boolean };

/**
 * Smallest possible error boundary: renders `fallback` once any child throws
 * while rendering (e.g. a texture that fails to load in useTexture). Keyed by
 * the caller (e.g. on the URL) to try again with new input.
 */
export class FallbackBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    this.props.onError?.(error, info);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
