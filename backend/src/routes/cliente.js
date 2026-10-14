/* ============================================
   DREAM DAY — Rutas: Cliente registrado (app móvil)

   GET /api/cliente/cotizaciones — cotizaciones con el correo de la cuenta

   Solo cuentas con correo verificado (el login ya lo exige), porque las
   cotizaciones se ligan por correo. Se devuelven los mismos campos que
   la consulta pública por código (sin precios ni notas internas).
   El detalle usa GET /api/cotizaciones/consultar/:codigo.
   ============================================ */

var express = require('express');
var router = express.Router();
var auth = require('../middleware/auth');
var Cotizacion = require('../models/Cotizacion');

router.use(auth);

router.get('/cotizaciones', async function (req, res, next) {
  try {
    if (req.usuario.emailVerificado === false) {
      return res.status(403).json({ error: 'Primero verifica tu correo.' });
    }

    var cotizaciones = await Cotizacion.find({ 'cliente.email': req.usuario.email })
      .select('codigoReferencia estado evento.fecha evento.horaInicio evento.personas evento.ubicacion servicios.nombre servicios.cantidad createdAt')
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      data: cotizaciones.map(function (cot) {
        return {
          codigoReferencia: cot.codigoReferencia,
          estado: cot.estado,
          evento: {
            fecha: cot.evento.fecha,
            horaInicio: cot.evento.horaInicio,
            personas: cot.evento.personas,
            ubicacion: cot.evento.ubicacion
          },
          servicios: cot.servicios.map(function (s) {
            return { nombre: s.nombre, cantidad: s.cantidad };
          }),
          createdAt: cot.createdAt
        };
      })
    });
  } catch (err) { next(err); }
});

module.exports = router;
