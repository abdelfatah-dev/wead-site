import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/global.css';
import App from './App.jsx';
import { initPwa } from './pwa/pwa.js';
import { API_URL } from './services/api.js';

// PWA: التثبيت والتحديث والاتصال (Service Worker في نسخة الإنتاج فقط)
initPwa({ apiUrl: API_URL });

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
