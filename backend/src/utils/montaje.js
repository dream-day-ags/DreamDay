/* ============================================
   DREAM DAY — Horas de montaje por categoría

   Cada categoría define cuántas horas antes del evento
   se entrega para montar (campo montajeHoras).
   Las categorías creadas antes de este campo no lo tienen:
   para no cambiar su comportamiento, "comida" y "bebidas"
   siguen con 1 hora y el resto con 0.
   ============================================ */

var MONTAJE_ANTERIOR = { comida: 1, bebidas: 1 };

function horasMontaje(categoria) {
  if (!categoria) return 0;
  if (typeof categoria.montajeHoras === 'number') return categoria.montajeHoras;
  return MONTAJE_ANTERIOR[categoria.slug] || 0;
}

// Valida el valor recibido del admin. Devuelve un mensaje de error o null.
function validarMontaje(valor) {
  if (typeof valor !== 'number' || isNaN(valor) || valor < 0 || valor > 12) {
    return 'Las horas de montaje deben ser un número entre 0 y 12.';
  }
  return null;
}

module.exports = { horasMontaje, validarMontaje };
