import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import frontendLogger from './utils/frontendLogger';
import marca from './config/marca';
import './styles/global.css';

// Aplicar la marca (colores, título, color del tema) antes de dibujar
(function aplicarMarca() {
  try {
    var raiz = document.documentElement;
    Object.keys(marca.colores).forEach(function (clave) {
      raiz.style.setProperty(clave, marca.colores[clave]);
    });
    document.title = marca.nombre + ' — ' + marca.eslogan;
    var theme = document.querySelector('meta[name="theme-color"]');
    if (theme) theme.setAttribute('content', marca.colores['--cafe-claro']);
    var desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute('content', marca.nombre + ' - ' + marca.descripcion);
  } catch (e) { /* no romper la app si algo falla */ }
})();

window.onerror = (message, source, lineno, colno, error) => {
  frontendLogger.error('Error JavaScript no capturado', {
    message,
    source,
    lineno,
    colno,
    stack: error?.stack,
  });
};

window.addEventListener('unhandledrejection', (event) => {
  frontendLogger.error('Promesa rechazada sin catch', {
    reason: event.reason?.message || String(event.reason),
  });
});

frontendLogger.info('Aplicación iniciada', {
  loadTimeMs: Math.round(performance.now()),
});

// Registrar el service worker (PWA) en producción: permite instalar y usar offline.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('/sw.js').catch(function (e) {
      frontendLogger.error('No se pudo registrar el service worker', { reason: String(e) });
    });
  });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);
