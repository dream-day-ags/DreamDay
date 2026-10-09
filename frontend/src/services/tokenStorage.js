/* ============================================
   DREAM DAY — Almacenamiento de tokens
   Un solo lugar para leer/guardar/borrar los tokens.
   Se guardan en localStorage para que todas las pestañas
   compartan la misma sesión.
   ============================================ */

export var CLAVE_ACCESS = 'dreamday_token';
export var CLAVE_REFRESH = 'dreamday_refresh';

export function leerTokens() {
  return {
    access: localStorage.getItem(CLAVE_ACCESS),
    refresh: localStorage.getItem(CLAVE_REFRESH)
  };
}

export function guardarTokens(access, refresh) {
  localStorage.setItem(CLAVE_ACCESS, access);
  localStorage.setItem(CLAVE_REFRESH, refresh);
}

export function borrarTokens() {
  localStorage.removeItem(CLAVE_ACCESS);
  localStorage.removeItem(CLAVE_REFRESH);
}
