import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import AppErrorBoundary from './components/AppErrorBoundary.jsx';
import UpdateNotice from './components/UpdateNotice.jsx';
import MusicPlayer from './components/MusicPlayer.jsx';
import './styles.css';
import './ui.css';
import './vault-cards.css';
import './cards.css';
import './vault.css';
import './intro.css';
import './menu.css';
import './road.css';
import './franchise.css';
import './dev.css';
import './court-ui.css';
import './scorebug.css';
import './game.css';
import './contest.css';
import './world.css';
import './seasons.css';
import './cutscene.css';
import { initMotion } from './lib/motion.js';
import { initSound } from './lib/sound.js';
import { initControls } from './lib/gamepad.js';
import { PadToast } from './components/Controls.jsx';
import { watchCrashes } from './lib/crash.js';

watchCrashes();
initMotion();
initSound();
initControls();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.warn('Courtside offline shell could not be registered:', error);
    });
  });
}

const CANONICAL_HOST = 'new-repository-for-my-sleeper-knock.vercel.app';
if (
  import.meta.env.PROD &&
  window.location.hostname.startsWith('new-repository-for-my-sleeper-knockoff-') &&
  window.location.hostname.endsWith('.vercel.app')
) {
  window.location.replace(
    'https://' + CANONICAL_HOST + window.location.pathname + window.location.search + window.location.hash
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('App root element #root is missing.');

createRoot(root).render(
  <React.StrictMode>
    <AppErrorBoundary><App /></AppErrorBoundary>
    <MusicPlayer />
    <PadToast />
    <UpdateNotice />
  </React.StrictMode>
);
