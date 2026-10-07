/* ============================================
   DREAM DAY — Servicio: Notificaciones push

   Envía notificaciones a la app móvil usando el
   servicio de Expo (https://exp.host). Nunca bloquea:
   si falla, solo se registra en el log.

   Los tokens que Expo reporta como inválidos
   (app desinstalada) se borran del usuario.
   ============================================ */

var axios = require('axios');
var Usuario = require('../models/Usuario');
var logger = require('../config/logger');

var EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
var ROLES_AVISO_COTIZACION = ['superadmin', 'admin', 'editor'];

function esTokenExpo(token) {
  return typeof token === 'string' && /^Expo(nent)?PushToken\[.+\]$/.test(token);
}

/**
 * Enviar una notificación a una lista de tokens.
 * data: datos extra que recibe la app (ej. { cotizacionId })
 */
async function enviar(tokens, titulo, cuerpo, data) {
  var validos = (tokens || []).filter(esTokenExpo);
  if (validos.length === 0) return;

  var mensajes = validos.map(function (token) {
    return {
      to: token,
      title: titulo,
      body: cuerpo,
      data: data || {},
      sound: 'default',
      channelId: 'default',
      priority: 'high'
    };
  });

  // Expo acepta hasta 100 mensajes por petición
  for (var i = 0; i < mensajes.length; i += 100) {
    var lote = mensajes.slice(i, i + 100);
    var res = await axios.post(EXPO_PUSH_URL, lote, {
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      timeout: 10000
    });

    // Borrar tokens de dispositivos donde ya no está la app
    var tickets = (res.data && res.data.data) || [];
    var invalidos = [];
    tickets.forEach(function (ticket, idx) {
      if (ticket.status === 'error' && ticket.details && ticket.details.error === 'DeviceNotRegistered') {
        invalidos.push(lote[idx].to);
      }
    });
    if (invalidos.length > 0) {
      await Usuario.updateMany({}, { $pull: { pushTokens: { $in: invalidos } } });
      logger.info('Push tokens inválidos eliminados', { context: { cantidad: invalidos.length } });
    }
  }
}

/**
 * Avisar a los admins (superadmin, admin, editor) de una cotización nueva.
 * No lanza errores: es "best effort".
 */
async function avisarNuevaCotizacion(cotizacion) {
  try {
    var usuarios = await Usuario.find({
      activo: true,
      rol: { $in: ROLES_AVISO_COTIZACION }
    }).select('+pushTokens');

    var tokens = [];
    usuarios.forEach(function (u) { tokens = tokens.concat(u.pushTokens || []); });
    if (tokens.length === 0) return;

    var evento = cotizacion.evento || {};
    var cuerpo = (cotizacion.cliente && cotizacion.cliente.nombre ? cotizacion.cliente.nombre : 'Cliente') +
      ' · ' + (evento.fecha || '') +
      ' · ' + (cotizacion.servicios ? cotizacion.servicios.length : 0) + ' servicio(s)';

    await enviar(
      tokens,
      '🎉 Nueva cotización ' + cotizacion.codigoReferencia,
      cuerpo,
      { cotizacionId: String(cotizacion._id), tipo: 'nueva_cotizacion' }
    );

    logger.info('Push de nueva cotización enviado', {
      context: { codigo: cotizacion.codigoReferencia, dispositivos: tokens.length }
    });
  } catch (err) {
    logger.error('Error enviando push de nueva cotización (no bloqueante)', {
      error: err.message,
      context: { codigo: cotizacion.codigoReferencia }
    });
  }
}

module.exports = { enviar, avisarNuevaCotizacion, esTokenExpo };
