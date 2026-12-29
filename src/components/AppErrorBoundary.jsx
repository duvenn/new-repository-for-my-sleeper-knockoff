import React from 'react';
import {noteCrash} from '../lib/crash.js';

export default class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    noteCrash(error);
    console.error('Courtside screen error:', error, info?.componentStack || '');
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <main className="cs-crash-recovery" role="alert">
        <div className="cs-crash-recovery-mark">CS</div>
        <small>COURTSIDE · RECOVERY</small>
        <h1>WE HIT A<br/><em>SCREEN ERROR.</em></h1>
        <p>Your saved league and franchise data have not been cleared. Reload the app to recover this screen.</p>
        <button type="button" onClick={() => window.location.reload()}>RELOAD COURTSIDE</button>
      </main>
    );
  }
}
