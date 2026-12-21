import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Request persistent storage gracefully so offline 3D models resist mobile eviction
if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
  navigator.storage.persist().catch(() => {});
}

// Register offline-first PWA service worker ONLY on web/PWA (never inside native Capacitor APK shell)
const isNativeCapacitor = typeof window !== 'undefined' && 'Capacitor' in window && Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());
if (!isNativeCapacitor && 'serviceWorker' in navigator) {
  import('virtual:pwa-register')
    .then(({ registerSW }) => {
      const updateSW = registerSW({
        immediate: false,
        onNeedRefresh() {
          window.dispatchEvent(new CustomEvent('lot-sw-update', { detail: { updateSW } }));
        },
      });
    })
    .catch(() => {});
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
