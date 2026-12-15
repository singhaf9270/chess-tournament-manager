import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './styles.css';

function Root() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [updater] = useState(() => {
    try {
      return registerSW({
        immediate: true,
        onNeedRefresh() {
          setNeedRefresh(true);
        },
        onOfflineReady() {
          console.info('Chess Tournament PWA is cached and ready for offline use.');
        },
      });
    } catch {
      return () => {};
    }
  });

  return (
    <App
      pwaUpdate={{
        needRefresh,
        updateServiceWorker: (reload) => {
          setNeedRefresh(false);
          updater(reload);
        },
      }}
    />
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
);
