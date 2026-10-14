/* ============================================
   DREAM DAY — Límites de peticiones por IP

   Evitan abuso de las rutas públicas: spam de
   cotizaciones (cada una envía correos y notificaciones
   push) y adivinar códigos de verificación.
   (server.js usa trust proxy para la IP real en Render)
   ============================================ */

var rateLimit = require('express-rate-limit');

function limite(minutos, maximo, mensaje) {
  return rateLimit({
    windowMs: minutos * 60 * 1000,
    max: maximo,
    message: { error: mensaje },
    standardHeaders: true,
    legacyHeaders: false,
    validate: false
  });
}

module.exports = {
  // Crear cotizaciones (formulario público)
  crearCotizacion: limite(60, 5, 'Has enviado muchas solicitudes. Intenta de nuevo en una hora.'),
  // Pedir código para consultar cotizaciones por email
  solicitarCodigo: limite(15, 5, 'Demasiadas solicitudes de código. Espera 15 minutos.'),
  // Verificar códigos de 6 dígitos (cliente y MFA)
  verificarCodigo: limite(15, 10, 'Demasiados intentos. Espera 15 minutos.'),
  // Crear cuentas desde la app (registro público)
  registro: limite(60, 5, 'Demasiadas cuentas creadas. Intenta de nuevo en una hora.')
};
