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
        <div
          className="crash-panel"
          style={{
            background: '#ff0000',
            color: '#ffffff',
            padding: '20px',
            borderRadius: '10px',
            minHeight: '200px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px',
            zIndex: 9999,
          }}
        >
          <h2 style={{ fontSize: '24px', margin: 0 }}>⚠ CORTICAL FAULT</h2>
          <p style={{ margin: 0, fontFamily: 'monospace' }}>
            {String(this.state.error?.message ?? this.state.error)}
          </p>
          <button
            type="button"
            style={{
              padding: '10px 20px',
              fontSize: '16px',
              background: '#ffffff',
              color: '#ff0000',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer',
            }}
            onClick={() => this.setState({ error: null })}
          >
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
