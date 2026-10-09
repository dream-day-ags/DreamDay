/* ============================================
   DREAM DAY — Modelo: Disponibilidad
   
   Registra si un servicio esta disponible, ocupado
   o bloqueado en una fecha especifica.
   
   Se crea automaticamente al confirmar una cita,
   o manualmente cuando el admin bloquea fechas.
   ============================================ */

var mongoose = require('mongoose');

var disponibilidadSchema = new mongoose.Schema({
  servicioId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Servicio',
    required: true
  },
  fecha: {
    type: String,        // Formato: YYYY-MM-DD
    required: true
  },
  estado: {
    type: String,
    enum: ['disponible', 'ocupado', 'bloqueado_admin'],
    default: 'disponible'
  },
  citaId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Cita',
    default: null
  },
  motivoBloqueo: {
    type: String,
    default: null
  },
  bloqueadoPor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Usuario',
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Único por servicio + fecha + cotización (citaId):
// - cada cotización confirmada ocupa el servicio UNA vez ese día, así un
//   servicio con capacidadDiaria > 1 puede tener varias confirmadas
// - un bloqueo del admin tiene citaId null → máximo un bloqueo por día
// (Antes era único por servicio + fecha: ver utils/migrarIndices.js)
// También sirve para buscar rápido por servicio + fecha.
disponibilidadSchema.index({ servicioId: 1, fecha: 1, citaId: 1 }, { unique: true });
// Buscar por fecha (para ver todo lo de un dia)
disponibilidadSchema.index({ fecha: 1 });

module.exports = mongoose.model('Disponibilidad', disponibilidadSchema);
