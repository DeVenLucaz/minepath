import React from 'react';
import { clearMinepathStorage } from '../store/settingsStore';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  handleResetSave = () => {
    clearMinepathStorage();
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      const errMsg =
        this.state.error && typeof this.state.error.toString === 'function'
          ? this.state.error.toString()
          : String(this.state.error || 'Unknown error');

      return (
        <div
          style={{
            padding: '24px',
            background: 'linear-gradient(160deg, #171f66 0%, #3a1275 50%, #164e27 100%)',
            color: '#fff',
            minHeight: '100dvh',
            width: '100%',
            overflowY: 'auto',
            fontFamily: 'system-ui, -apple-system, sans-serif',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            gap: '14px',
          }}
        >
          <div style={{ fontSize: '42px', lineHeight: 1 }}>🐔</div>
          <h1 style={{ fontSize: '24px', fontWeight: 900, color: '#FBBF24', margin: 0 }}>
            CHICKEN CRASH
          </h1>
          <p style={{ color: '#E2E8F0', margin: 0, maxWidth: '340px', fontSize: '14px' }}>
            Something tripped on the minefield. Reload or clear corrupted save data if it keeps happening.
          </p>
          <div
            style={{
              background: 'rgba(15, 23, 42, 0.78)',
              border: '1px solid rgba(255,255,255,0.16)',
              padding: '12px 16px',
              borderRadius: '14px',
              textAlign: 'left',
              maxWidth: '90vw',
              overflowX: 'auto',
              fontSize: '12px',
              color: '#FDA4AF',
            }}
          >
            {errMsg}
          </div>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <button
              onClick={() => window.location.reload()}
              style={{
                padding: '12px 22px',
                background: '#22C55E',
                color: '#fff',
                border: 'none',
                borderBottom: '4px solid #15803D',
                borderRadius: '14px',
                fontWeight: 900,
                cursor: 'pointer',
              }}
            >
              RETRY FLIGHT
            </button>
            <button
              onClick={this.handleResetSave}
              style={{
                padding: '12px 22px',
                background: '#EF4444',
                color: '#fff',
                border: 'none',
                borderBottom: '4px solid #B91C1C',
                borderRadius: '14px',
                fontWeight: 900,
                cursor: 'pointer',
              }}
            >
              RESET SAVE DATA
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
