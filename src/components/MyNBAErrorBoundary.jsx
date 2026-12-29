import React from 'react';
import {noteCrash} from '../lib/crash.js';

export default class MyNBAErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    noteCrash(error,'mynba');
    console.error('MyNBA screen error. Existing franchise saves were not cleared:', error, info?.componentStack || '');
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <main className="mnba-crash-recovery" role="alert">
        <div className="mnba-crash-mark">MyFranchise</div>
        <small>COURTSIDE · FRANCHISE RECOVERY</small>
        <h1>YOUR FRANCHISE<br/><em>IS STILL HERE.</em></h1>
        <p>MyFranchise hit a screen error. This recovery screen does not reset or overwrite your local or cloud franchise save.</p>
        <div className="mnba-recovery-actions">
          <button type="button" onClick={() => this.setState({ hasError: false })}>TRY AGAIN</button>
          <button type="button" onClick={this.props.onBack}>RETURN TO MENU</button>
        </div>
      </main>
    );
  }
}
