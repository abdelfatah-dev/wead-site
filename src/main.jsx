import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/global.css';
import App from './App.jsx';
import { initPwa } from './pwa/pwa.js';
import { API_URL } from './services/api.js';
import { startPrefs } from './services/prefs.js';

// PWA: التثبيت والتحديث والاتصال (Service Worker في نسخة الإنتاج فقط)
initPwa({ apiUrl: API_URL });
startPrefs();

// بعد نشر نسخة جديدة، الصفحة المفتوحة ممكن تطلب ملف قديم اتشال فتظهر بيضا: نعمل تحديث مرة واحدة بس
window.addEventListener('vite:preloadError', (event) => {
  const key = 'waed_chunk_reload';
  if (sessionStorage.getItem(key) === location.pathname) return;
  sessionStorage.setItem(key, location.pathname);
  event.preventDefault();
  location.reload();
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
