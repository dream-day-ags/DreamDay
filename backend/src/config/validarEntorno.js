/* ============================================
   Validación de variables de entorno al arrancar

   En producción, si falta una variable crítica o el
   secreto es el de desarrollo, el servidor NO arranca
   y explica qué falta. Así evitamos subir un cliente
   con secretos débiles o sin base de datos.
   ============================================ */

var logger = require('./logger');

var SECRETO_DEV = 'dreamday_secret_dev';

function validarEntorno() {
  var esProd = (process.env.NODE_ENV || 'development') === 'production';
  var errores = [];
  var avisos = [];

  function exigir(mensaje) { (esProd ? errores : avisos).push(mensaje); }

  if (!process.env.MONGODB_URI) {
    exigir('MONGODB_URI no está definida (en desarrollo se usa la base local).');
  }

  var secreto = process.env.JWT_SECRET;
  if (!secreto || secreto === SECRETO_DEV) {
    exigir('JWT_SECRET no está definida o es el valor de ejemplo. Usa un secreto único por cliente.');
  } else if (secreto.length < 16) {
    exigir('JWT_SECRET es demasiado corta; usa 32+ caracteres aleatorios.');
  }

  if (esProd && !process.env.FRONTEND_URL) {
    avisos.push('FRONTEND_URL no está definida; el CORS usará el dominio por defecto.');
  }

  avisos.forEach(function (m) { logger.warn('[entorno] ' + m); });

  if (errores.length) {
    console.error('\n======================================================');
    console.error('  No se puede arrancar: faltan variables obligatorias');
    errores.forEach(function (m) { console.error('   - ' + m); });
    console.error('  Revisa .env.example y las variables en Render.');
    console.error('======================================================\n');
    errores.forEach(function (m) { logger.error('[entorno] ' + m); });
    process.exit(1);
  }
}

module.exports = validarEntorno;
