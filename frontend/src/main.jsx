import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Handle runtime errors gracefully
window.addEventListener('error', (event) => {
  // Filter out chrome extension errors
  if (event.message && event.message.includes('message port closed')) {
    console.warn('Chrome extension communication error (can be safely ignored):', event.message);
    event.preventDefault(); // Prevent the error from being logged as uncaught
    return;
  }
});

// Handle unhandled promise rejections
window.addEventListener('unhandledrejection', (event) => {
  if (event.reason && event.reason.message && event.reason.message.includes('message port closed')) {
    console.warn('Chrome extension promise rejection (can be safely ignored):', event.reason.message);
    event.preventDefault();
    return;
  }
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
