import { Component, type ReactNode } from "react";

export class Recovery extends Component<{
  children: ReactNode;
  fallback?: ReactNode;
}> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      this.props.fallback ?? (
        <main className="app">
          <section className="panel narrow">
            <h1>Reality Quest</h1>
            <p role="status">
              This screen could not open. Reload to try again. Your saved
              journey will stay in this browser.
            </p>
            <button className="primary" onClick={() => location.reload()}>
              Reload Reality Quest
            </button>
          </section>
        </main>
      )
    );
  }
}
