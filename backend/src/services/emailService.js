/* ============================================
   DREAM DAY — Servicio: Email (Brevo o Resend)

   Proveedores por API HTTP (sin SMTP, evita problemas IPv4/IPv6):
   1. Brevo   — si hay BREVO_API_KEY y BREVO_SENDER_EMAIL.
                Envía a cualquier correo con un remitente verificado
                (puede ser un Gmail), sin dominio propio.
   2. Resend  — si hay RESEND_API_KEY. Sin dominio verificado
                (remitente onboarding@resend.dev) SOLO envía al
                correo del dueño de la cuenta de Resend.
   3. Simulado en consola — si no hay ninguno (desarrollo).

   Si el proveedor falla devuelve { enviado: false } para que
   quien llama pueda avisar al usuario.
   ============================================ */

var logger = require('../config/logger');
var MARCA = require('../config/marca');

// Número de WhatsApp solo en dígitos, para los enlaces wa.me
var WA_DIGITOS = String(MARCA.contacto.whatsapp).replace(/\D/g, '');

var BREVO_API_KEY = process.env.BREVO_API_KEY || '';
var BREVO_SENDER_EMAIL = process.env.BREVO_SENDER_EMAIL || '';
var BREVO_SENDER_NAME = process.env.BREVO_SENDER_NAME || MARCA.nombre;
var RESEND_API_KEY = process.env.RESEND_API_KEY || '';
var FROM_EMAIL = process.env.FROM_EMAIL || (MARCA.nombre + ' <onboarding@resend.dev>');

var PROVEEDOR = BREVO_API_KEY && BREVO_SENDER_EMAIL ? 'brevo'
  : RESEND_API_KEY ? 'resend'
  : 'simulado';
logger.info('Email: proveedor ' + PROVEEDOR);
console.log('[email] Proveedor: ' + PROVEEDOR);
if (BREVO_API_KEY && !BREVO_SENDER_EMAIL) {
  console.log('[email] Falta BREVO_SENDER_EMAIL: Brevo no se usará');
}

async function enviarConBrevo(para, asunto, html) {
  var response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': BREVO_API_KEY, 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify({
      sender: { name: BREVO_SENDER_NAME, email: BREVO_SENDER_EMAIL },
      to: [{ email: para }],
      subject: asunto,
      htmlContent: html
    })
  });
  var data = await response.json().catch(function () { return {}; });
  return { ok: response.ok, id: data.messageId, data: data };
}

async function enviarConResend(para, asunto, html) {
  var response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + RESEND_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM_EMAIL, to: [para], subject: asunto, html: html })
  });
  var data = await response.json().catch(function () { return {}; });
  return { ok: response.ok, id: data.id, data: data };
}

// ── Enviar email con el proveedor configurado ────────────────
async function enviarEmail(para, asunto, html) {
  if (PROVEEDOR === 'simulado') {
    console.log('\n╔══════════════════════════════════════╗');
    console.log('║     📧  EMAIL (SIMULADO)             ║');
    console.log('╠══════════════════════════════════════╣');
    console.log('║  Para:   ' + String(para).padEnd(28) + '║');
    console.log('║  Asunto: ' + String(asunto).substring(0, 28).padEnd(28) + '║');
    console.log('╚══════════════════════════════════════╝\n');
    return { enviado: true, simulado: true };
  }

  try {
    var r = PROVEEDOR === 'brevo'
      ? await enviarConBrevo(para, asunto, html)
      : await enviarConResend(para, asunto, html);
    if (r.ok) {
      logger.info('Email enviado (' + PROVEEDOR + ')', { context: { para, asunto, id: r.id } });
      return { enviado: true, simulado: false, id: r.id };
    }
    logger.error(PROVEEDOR + ' error: ' + JSON.stringify(r.data));
    console.log('\n⚠️  ' + PROVEEDOR + ' error: ' + JSON.stringify(r.data));
  } catch (err) {
    logger.error('Error enviando email: ' + err.message);
    console.log('\n⚠️  Error enviando email: ' + err.message);
  }
  // Un fallo real: avisar a quien llama (antes se "simulaba" y el
  // usuario esperaba un código que nunca llegaba)
  return { enviado: false, simulado: false };
}

// El nombre lo escribe el usuario: escaparlo para que no meta HTML en el correo
function escaparHTML(texto) {
  return String(texto).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

// ── Plantilla HTML base ──────────────────────────────────────
function plantillaHTML(titulo, contenido) {
  return '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;background:#FDF9F5;">' +
    '<div style="background:#fff;border-radius:16px;padding:30px;box-shadow:0 2px 12px rgba(0,0,0,0.08);">' +
    '<div style="text-align:center;margin-bottom:20px;">' +
    '<h1 style="font-family:Georgia,serif;color:' + MARCA.color + ';font-size:2rem;margin:0;">' + escaparHTML(MARCA.nombre) + '</h1>' +
    '<p style="color:#999;font-size:0.85rem;margin-top:4px;">' + escaparHTML(MARCA.eslogan) + '</p>' +
    '</div>' +
    '<h2 style="color:#5B3A29;font-size:1.2rem;margin-bottom:15px;">' + titulo + '</h2>' +
    contenido +
    '<hr style="border:none;border-top:1px solid #E8D5C4;margin:25px 0 15px;">' +
    '<p style="color:#999;font-size:0.75rem;text-align:center;">' + escaparHTML(MARCA.nombre) + ' — ' + escaparHTML(MARCA.contacto.ciudad) + '<br>Este es un correo automático, no responder a este email.<br>WhatsApp: ' + escaparHTML(MARCA.contacto.whatsapp) + '</p>' +
    '</div></body></html>';
}

// ══════════════════════════════════════════════════════════════
var emailService = {

  enviarCodigoMFA: async function (email, codigo) {
    var html = plantillaHTML('Código de Verificación',
      '<p style="color:#555;line-height:1.6;">Usa el siguiente código para completar tu inicio de sesión:</p>' +
      '<div style="text-align:center;margin:25px 0;">' +
      '<span style="display:inline-block;background:#F5EDE6;color:#5B3A29;font-size:2rem;font-weight:bold;letter-spacing:8px;padding:15px 30px;border-radius:12px;border:2px solid #E8D5C4;">' + codigo + '</span>' +
      '</div>' +
      '<p style="color:#555;font-size:0.85rem;">Este código expira en <strong>10 minutos</strong>.</p>' +
      '<p style="color:#999;font-size:0.8rem;">Si no solicitaste este código, ignora este mensaje.</p>'
    );
    return await enviarEmail(email, 'Tu código de verificación — ' + MARCA.nombre, html);
  },

  enviarRecuperacion: async function (email, token, nombre) {
    var link = (process.env.FRONTEND_URL || 'http://localhost:5173') + '/admin/reset-password?token=' + token;
    var html = plantillaHTML('Recuperar Contraseña',
      '<p style="color:#555;line-height:1.6;">Hola' + (nombre ? ' <strong>' + nombre + '</strong>' : '') + ',</p>' +
      '<p style="color:#555;line-height:1.6;">Recibimos una solicitud para restablecer tu contraseña:</p>' +
      '<div style="text-align:center;margin:25px 0;">' +
      '<a href="' + link + '" style="display:inline-block;background:linear-gradient(135deg,#C9A68D,#D4B8A5);color:#fff;text-decoration:none;padding:14px 35px;border-radius:10px;font-weight:bold;font-size:1rem;">Restablecer Contraseña</a>' +
      '</div>' +
      '<p style="color:#999;font-size:0.8rem;">O copia este enlace:</p>' +
      '<p style="color:#C9A68D;font-size:0.8rem;word-break:break-all;">' + link + '</p>' +
      '<p style="color:#555;font-size:0.85rem;">Expira en <strong>30 minutos</strong>.</p>'
    );
    return await enviarEmail(email, 'Recuperar contraseña — ' + MARCA.nombre, html);
  },

  enviarSMS: async function (telefono, codigo) {
    logger.info('📱 [SMS] OTP generado', { context: { para: telefono, codigo: codigo } });
    console.log('\n╔══════════════════════════════════════╗');
    console.log('║     📱  OTP SMS                      ║');
    console.log('╠══════════════════════════════════════╣');
    console.log('║  Para:   ' + String(telefono).padEnd(28) + '║');
    console.log('║  Código: ' + String(codigo).padEnd(28) + '║');
    console.log('╚══════════════════════════════════════╝\n');
    return { enviado: true, simulado: true };
  },

  enviarLlamada: async function (telefono, codigo) {
    logger.info('📞 [LLAMADA] Código generado', { context: { para: telefono, codigo: codigo } });
    console.log('\n╔══════════════════════════════════════╗');
    console.log('║     📞  LLAMADA                      ║');
    console.log('╠══════════════════════════════════════╣');
    console.log('║  Para:   ' + String(telefono).padEnd(28) + '║');
    console.log('║  Código: ' + String(codigo).padEnd(28) + '║');
    console.log('╚══════════════════════════════════════╝\n');
    return { enviado: true, simulado: true };
  },

  enviarCotizacionAceptada: async function (email, nombre, codigoReferencia) {
    var whatsappLink = 'https://wa.me/' + WA_DIGITOS + '?text=Hola!%20Mi%20cotización%20' + codigoReferencia + '%20fue%20aceptada.%20Quisiera%20coordinar%20los%20detalles.';
    var html = plantillaHTML('¡Tu cotización fue aceptada! 🎉',
      '<p style="color:#555;line-height:1.6;">Hola <strong>' + (nombre || 'Cliente') + '</strong>,</p>' +
      '<p style="color:#555;line-height:1.6;">Tu cotización <strong style="color:#C9A68D;">' + codigoReferencia + '</strong> ha sido <strong style="color:#27ae60;">aceptada</strong>.</p>' +
      '<p style="color:#555;line-height:1.6;">Coordina los detalles por WhatsApp:</p>' +
      '<div style="text-align:center;margin:25px 0;">' +
      '<a href="' + whatsappLink + '" style="display:inline-block;background:#25D366;color:#fff;text-decoration:none;padding:14px 35px;border-radius:10px;font-weight:bold;font-size:1rem;">💬 Contactar por WhatsApp</a>' +
      '</div>'
    );
    return await enviarEmail(email, '¡Cotización aceptada! — ' + MARCA.nombre, html);
  },

  enviarConfirmacionCotizacion: async function (email, nombre, codigoReferencia) {
    var consultarLink = (process.env.FRONTEND_URL || 'http://localhost:5173') + '/mi-cotizacion';
    var html = plantillaHTML('Cotización Recibida',
      '<p style="color:#555;line-height:1.6;">Hola <strong>' + (nombre || 'Cliente') + '</strong>,</p>' +
      '<p style="color:#555;line-height:1.6;">Recibimos tu solicitud. Tu código:</p>' +
      '<div style="text-align:center;margin:25px 0;">' +
      '<span style="display:inline-block;background:#F5EDE6;color:#5B3A29;font-size:1.8rem;font-weight:bold;letter-spacing:4px;padding:15px 30px;border-radius:12px;border:2px solid #E8D5C4;">' + codigoReferencia + '</span>' +
      '</div>' +
      '<p style="color:#555;line-height:1.6;">Te contactaremos por WhatsApp para los detalles.</p>' +
      '<div style="text-align:center;margin:20px 0;">' +
      '<a href="' + consultarLink + '" style="display:inline-block;background:linear-gradient(135deg,#C9A68D,#D4B8A5);color:#fff;text-decoration:none;padding:12px 30px;border-radius:10px;font-weight:bold;">Consultar estado</a>' +
      '</div>'
    );
    return await enviarEmail(email, 'Cotización recibida: ' + codigoReferencia + ' — ' + MARCA.nombre, html);
  },

  enviarVerificacionCorreo: async function (email, codigo, nombre) {
    var html = plantillaHTML('Activa tu cuenta',
      '<p style="color:#555;line-height:1.6;">Hola' + (nombre ? ' <strong>' + escaparHTML(nombre) + '</strong>' : '') + ', gracias por registrarte.</p>' +
      '<p style="color:#555;line-height:1.6;">Escribe este código en la app para activar tu cuenta:</p>' +
      '<div style="text-align:center;margin:25px 0;">' +
      '<span style="display:inline-block;background:#F5EDE6;color:#5B3A29;font-size:2rem;font-weight:bold;letter-spacing:8px;padding:15px 30px;border-radius:12px;border:2px solid #E8D5C4;">' + codigo + '</span>' +
      '</div>' +
      '<p style="color:#555;font-size:0.85rem;">Este código expira en <strong>10 minutos</strong>.</p>' +
      '<p style="color:#999;font-size:0.8rem;">Si no creaste una cuenta, ignora este mensaje.</p>'
    );
    return await enviarEmail(email, 'Activa tu cuenta — ' + MARCA.nombre, html);
  },

  enviarCodigoAccesoCliente: async function (email, codigo) {
    var html = plantillaHTML('Tu código de acceso',
      '<p style="color:#555;line-height:1.6;">Ingresa el siguiente código para consultar tus cotizaciones:</p>' +
      '<div style="text-align:center;margin:25px 0;">' +
      '<span style="display:inline-block;background:#F5EDE6;color:#5B3A29;font-size:2rem;font-weight:bold;letter-spacing:8px;padding:15px 30px;border-radius:12px;border:2px solid #E8D5C4;">' + codigo + '</span>' +
      '</div>' +
      '<p style="color:#555;font-size:0.85rem;">Este código expira en <strong>10 minutos</strong>.</p>' +
      '<p style="color:#999;font-size:0.8rem;">Si no solicitaste este código, ignora este mensaje.</p>'
    );
    return await enviarEmail(email, 'Tu código de acceso — ' + MARCA.nombre, html);
  }
};

module.exports = emailService;
