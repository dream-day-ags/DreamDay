/* ============================================
   DREAM DAY — Notificaciones (PWA)

   - Pide permiso al usuario (solo con un clic suyo).
   - Muestra notificaciones del sistema a través del service worker
     (en Android, `new Notification()` no funciona; showNotification sí).
   - Guarda en el dispositivo (localStorage) los códigos de las
     cotizaciones del cliente y su último estado. Al abrir la app
     se revisan y, si el estado cambió, se avisa con una notificación.
   ============================================ */
import api from '../services/api';
import frontendLogger from './frontendLogger';

var CLAVE = 'dd_mis_cotizaciones';
var MAX_CODIGOS = 5;

var ETIQUETAS = {
  pendiente: 'Pendiente',
  en_negociacion: 'En negociación',
  confirmada: 'Confirmada',
  rechazada: 'Rechazada',
  cancelada: 'Cancelada',
  conflicto: 'En revisión',
  completada: 'Completada'
};

export function soportaNotificaciones() {
  return typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator;
}

export function permisoActual() {
  return soportaNotificaciones() ? Notification.permission : 'denied';
}

export async function pedirPermiso() {
  if (!soportaNotificaciones()) return 'denied';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

// Espera al service worker como máximo 3 s (en desarrollo no hay SW)
function registroSW() {
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise(function (resolve) { setTimeout(function () { resolve(null); }, 3000); })
  ]);
}

export async function notificar(titulo, cuerpo, url) {
  if (permisoActual() !== 'granted') return false;
  var opciones = {
    body: cuerpo,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: 'dreamday-' + titulo,
    data: { url: url || '/mi-cotizacion' }
  };
  try {
    var reg = await registroSW();
    if (reg) { await reg.showNotification(titulo, opciones); return true; }
    new Notification(titulo, opciones); // respaldo (navegadores de escritorio)
    return true;
  } catch (e) {
    frontendLogger.warn('No se pudo mostrar la notificación', { reason: String(e) });
    return false;
  }
}

/* ---------- Cotizaciones guardadas en el dispositivo ---------- */

function leer() {
  try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch { return {}; }
}

function escribir(mapa) {
  try {
    var codigos = Object.keys(mapa);
    // Conserva solo las más recientes
    codigos.slice(0, Math.max(0, codigos.length - MAX_CODIGOS)).forEach(function (c) { delete mapa[c]; });
    localStorage.setItem(CLAVE, JSON.stringify(mapa));
  } catch { /* almacenamiento lleno o bloqueado */ }
}

export function recordarCotizacion(codigo, estado) {
  if (!codigo) return;
  var mapa = leer();
  delete mapa[codigo];            // la mueve al final (más reciente)
  mapa[codigo] = estado || 'pendiente';
  escribir(mapa);
}

// Compara con el estado guardado; si cambió, avisa y lo actualiza
export function revisarCambio(cot) {
  if (!cot || !cot.codigoReferencia) return;
  var mapa = leer();
  var anterior = mapa[cot.codigoReferencia];
  if (anterior && anterior !== cot.estado) {
    notificar(
      'Tu cotización cambió de estado',
      cot.codigoReferencia + ': ahora está «' + (ETIQUETAS[cot.estado] || cot.estado) + '».',
      '/mi-cotizacion'
    );
  }
  recordarCotizacion(cot.codigoReferencia, cot.estado);
}

// Al abrir la app: consulta las cotizaciones guardadas y avisa de cambios
export async function revisarMisCotizaciones() {
  if (permisoActual() !== 'granted' || !navigator.onLine) return;
  var codigos = Object.keys(leer());
  for (var i = 0; i < codigos.length; i++) {
    try {
      var res = await api.get('/cotizaciones/consultar/' + codigos[i]);
      revisarCambio(res.data.data);
    } catch { /* sin red o código ya no existe */ }
  }
}
