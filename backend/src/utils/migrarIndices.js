/* ============================================
   DREAM DAY — Migración de índices al iniciar

   Disponibilidad tenía un índice único { servicioId, fecha }:
   solo permitía UN registro por servicio y día, así que un
   servicio con capacidadDiaria > 1 no podía confirmar una
   segunda cotización el mismo día (error E11000).

   El modelo ahora usa { servicioId, fecha, citaId }. Mongoose
   crea los índices nuevos pero NUNCA borra los viejos, así que
   aquí se borra el anterior. Es seguro correrla varias veces.
   ============================================ */

var Disponibilidad = require('../models/Disponibilidad');
var logger = require('../config/logger');

var INDICE_ANTERIOR = 'servicioId_1_fecha_1';

async function migrarIndicesDisponibilidad() {
  try {
    var indices = await Disponibilidad.collection.indexes();
    var anterior = indices.find(function (i) { return i.name === INDICE_ANTERIOR; });

    if (anterior) {
      await Disponibilidad.collection.dropIndex(INDICE_ANTERIOR);
      logger.info('Migración: índice anterior de Disponibilidad eliminado', {
        context: { indice: INDICE_ANTERIOR, eraUnico: !!anterior.unique }
      });
    }

    // Crear los índices definidos en el modelo (el nuevo único)
    await Disponibilidad.createIndexes();

    // También en consola: en producción Winston solo escribe a archivos,
    // y así el resultado se ve en los logs de Render
    var finales = (await Disponibilidad.collection.indexes()).map(function (i) { return i.name; });
    console.log('[migración] Disponibilidad: ' +
      (anterior ? 'índice anterior eliminado. ' : 'índice anterior ya no existía. ') +
      'Índices: ' + finales.join(', '));
  } catch (err) {
    // No detener el servidor: solo registrar el problema
    logger.error('Migración de índices de Disponibilidad falló', {
      error: { message: err.message }
    });
    console.error('[migración] Disponibilidad FALLÓ: ' + err.message);
  }
}

module.exports = { migrarIndicesDisponibilidad };
