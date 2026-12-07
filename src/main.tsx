import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { AppWithErrorBoundary } from './App.tsx';
import './index.css';

if (typeof window !== 'undefined') {
  registerSW({ immediate: true });
}

// Global uncaught error logger for web hosting diagnostics
if (typeof window !== 'undefined') {
  const isBenignViteHmrError = (err: unknown): boolean => {
    const msg = err instanceof Error ? `${err.message} ${err.stack || ''}` : String(err || '');
    return (
      msg.includes('WebSocket closed without opened') ||
      msg.includes('@vite/client') ||
      msg.includes('failed to connect to websocket')
    );
  };

  window.addEventListener('error', (event) => {
    if (isBenignViteHmrError(event.error || event.message)) return;
    console.error('[Rowina Global Error]', event.error || event.message);
  });
  window.addEventListener('unhandledrejection', (event) => {
    if (isBenignViteHmrError(event.reason)) {
      event.preventDefault();
      return;
    }
    console.error('[Rowina Unhandled Promise]', event.reason);
  });
}

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <AppWithErrorBoundary />
    </StrictMode>,
  );
} else {
  console.error("Root element '#root' was not found in the DOM.");
}
