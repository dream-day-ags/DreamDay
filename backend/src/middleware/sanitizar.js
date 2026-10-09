/* ============================================
   DREAM DAY — Middleware: limpiar datos de entrada

   Protección contra inyección NoSQL. Si alguien envía
   { "usuarioId": { "$ne": null } } en vez de un texto,
   MongoDB lo interpretaría como un operador.
   Aquí se eliminan del body todas las claves que empiezan
   con "$" o que contienen "." (operadores y rutas).

   (express-mongo-sanitize no funciona con Express 5, y
   mongoose "sanitizeFilter" también bloquearía nuestras
   propias consultas con $in, $ne, $gte...)

   req.query no necesita limpieza: Express 5 usa el parser
   "simple", que solo produce textos y listas, no objetos.
   ============================================ */

var logger = require('../config/logger');

// Devuelve cuántas claves peligrosas eliminó (modifica el objeto).
function limpiar(valor, profundidad) {
  if (!valor || typeof valor !== 'object' || profundidad > 20) return 0;
  var eliminadas = 0;
  Object.keys(valor).forEach(function (clave) {
    if (clave.charAt(0) === '$' || clave.indexOf('.') !== -1) {
      delete valor[clave];
      eliminadas++;
    } else {
      eliminadas += limpiar(valor[clave], profundidad + 1);
    }
  });
  return eliminadas;
}

function sanitizarEntrada(req, res, next) {
  var eliminadas = limpiar(req.body, 0);
  if (eliminadas > 0) {
    logger.warn('Entrada con operadores NoSQL eliminados', {
      correlationId: req.correlationId,
      context: { ruta: req.originalUrl, ip: req.ip, claves: eliminadas }
    });
  }
  next();
}

module.exports = sanitizarEntrada;
module.exports.limpiar = limpiar;
