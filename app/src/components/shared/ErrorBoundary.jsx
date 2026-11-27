// ============================================================
// HOMUNCULUS — ERROR BOUNDARY
// ============================================================
// A seizure in one cortex should not take down the whole organism.
// Catches render errors below it and offers a reset instead of a
// white screen.

import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[homunculus render error]', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="crash-panel">
          <h2>cortical fault</h2>
          <p>
            A part of the control room failed to render:{' '}
            <code>{String(this.state.error?.message ?? this.state.error)}</code>
          </p>
          <button
            type="button"
            className="primary-btn"
            onClick={() => this.setState({ error: null })}
          >
            re-establish supervision
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
