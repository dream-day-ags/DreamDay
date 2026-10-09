/* ============================================
   DREAM DAY — Configuracion Axios
   Manejo de refresh token:
   - Una sola renovación a la vez, aunque fallen varias peticiones
   - Entre pestañas se usa un candado (navigator.locks): si otra
     pestaña ya renovó, se usan sus tokens en vez de renovar otra vez
   - Solo se cierra la sesión si el servidor rechaza el refresh token
   ============================================ */

import axios from 'axios';
import frontendLogger from '../utils/frontendLogger';
import { leerTokens, guardarTokens, borrarTokens } from './tokenStorage';

var API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

var api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' }
});

// Rutas donde un 401 significa "datos incorrectos", no "token expirado"
var RUTAS_SIN_REFRESH = ['/auth/login', '/auth/refresh', '/auth/mfa/verificar'];

// Promesa de la renovación en curso (en esta pestaña)
var renovacionEnCurso = null;

function conCandado(fn) {
  if (typeof navigator !== 'undefined' && navigator.locks && navigator.locks.request) {
    return navigator.locks.request('dreamday-refresh', fn);
  }
  return fn();
}

async function hacerRenovacion(accessQueFallo) {
  var tokens = leerTokens();
  if (!tokens.refresh) {
    var sinToken = new Error('Sin refresh token');
    sinToken.sesionTerminada = true;
    throw sinToken;
  }

  // Otra pestaña (o una renovación anterior) ya cambió el token
  if (tokens.access && tokens.access !== accessQueFallo) {
    return tokens.access;
  }

  try {
    var res = await axios.post(API_BASE_URL + '/auth/refresh', { refreshToken: tokens.refresh }, { timeout: 10000 });
    var datos = res.data.data;
    guardarTokens(datos.accessToken, datos.refreshToken);
    return datos.accessToken;
  } catch (err) {
    var status = err.response ? err.response.status : null;
    // 400/401: el refresh token ya no sirve → la sesión terminó
    // Otro error (red, servidor caído): no cerrar sesión
    if (status === 400 || status === 401) err.sesionTerminada = true;
    throw err;
  }
}

/**
 * Renueva el access token. Varias llamadas al mismo tiempo comparten
 * la misma renovación. Devuelve el nuevo access token.
 */
export function renovarSesion(accessQueFallo) {
  if (!renovacionEnCurso) {
    renovacionEnCurso = conCandado(function () { return hacerRenovacion(accessQueFallo); })
      .finally(function () { renovacionEnCurso = null; });
  }
  return renovacionEnCurso;
}

function terminarSesionLocal() {
  borrarTokens();
  var ruta = window.location.pathname;
  if (ruta.startsWith('/admin') && ruta !== '/admin/login') {
    window.location.href = '/admin/login';
  }
}

api.interceptors.request.use(
  function (config) {
    var token = leerTokens().access;
    if (token) {
      config.headers.Authorization = 'Bearer ' + token;
    }
    frontendLogger.debug('API Request', {
      method: config.method ? config.method.toUpperCase() : '',
      url: config.url
    });
    return config;
  },
  function (error) {
    frontendLogger.error('Error en request API', { message: error.message });
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  function (response) {
    frontendLogger.debug('API Response OK', {
      status: response.status,
      url: response.config.url
    });
    return response;
  },
  async function (error) {
    var config = error.config;
    var status = error.response ? error.response.status : null;
    var url = config ? config.url || '' : '';
    var message = (error.response && error.response.data && error.response.data.error) || error.message;
    frontendLogger.error('API Response Error', { status, url, message });

    var esRutaSinRefresh = RUTAS_SIN_REFRESH.some(function (r) { return url.includes(r); });
    if (status !== 401 || !config || esRutaSinRefresh || config._retry) {
      return Promise.reject(error);
    }

    // El token que usó esta petición ya no sirve: renovar y reintentar una vez
    if (!leerTokens().refresh) {
      terminarSesionLocal();
      return Promise.reject(error);
    }

    config._retry = true;
    try {
      var enviado = String(config.headers.Authorization || '').replace('Bearer ', '');
      await renovarSesion(enviado);
      return api(config); // el interceptor de request pone el token nuevo
    } catch (errRenovar) {
      if (errRenovar.sesionTerminada) terminarSesionLocal();
      return Promise.reject(error);
    }
  }
);

export default api;
