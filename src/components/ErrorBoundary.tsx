import { Component, type ReactNode } from "react";

/** Last line of defence: saved deadlines are untouched, so reloading recovers. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="crash">
        <h1>The forecast stopped loading.</h1>
        <p>Your deadlines are still saved in this browser. Reload to pick up where you left off.</p>
        <button className="btn btn-sun" onClick={() => location.reload()}>Reload</button>
      </main>
    );
  }
}
