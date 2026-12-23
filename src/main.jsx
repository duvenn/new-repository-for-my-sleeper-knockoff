import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.warn('Courtside offline shell could not be registered:', error);
    });
  });
}

const root = document.getElementById('root');
if (!root) throw new Error('App root element #root is missing.');

createRoot(root).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
