import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppWithErrorBoundary } from './App.tsx';
import './index.css';

// Global uncaught error logger for web hosting diagnostics
if (typeof window !== 'undefined') {
  window.addEventListener('error', (event) => {
    console.error('[Rowina Global Error]', event.error || event.message);
  });
  window.addEventListener('unhandledrejection', (event) => {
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
