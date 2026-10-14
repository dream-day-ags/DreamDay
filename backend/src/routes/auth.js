/* ============================================
   DREAM DAY — Rutas: Auth
   Práctica 3 — Sistema completo de autenticación
   
   POST /api/auth/login              — Login (paso 1)
   POST /api/auth/mfa/verificar      — Verificar OTP (paso 2)
   POST /api/auth/refresh            — Renovar access token
   POST /api/auth/logout             — Cerrar sesión actual
   GET  /api/auth/me                 — Datos del usuario actual
   POST /api/auth/password/solicitar — Solicitar recuperación
   POST /api/auth/password/reset     — Cambiar contraseña con token
   POST /api/auth/password/cambiar   — Cambiar contraseña (autenticado)
   POST /api/auth/pregunta-secreta   — Guardar pregunta secreta
   POST /api/auth/pregunta-secreta/verificar — Verificar pregunta
   ============================================ */

var express = require('express');
var router = express.Router();
var jwt = require('jsonwebtoken');
var crypto = require('crypto');
var bcrypt = require('bcrypt');
var rateLimit = require('express-rate-limit');
var Usuario = require('../models/Usuario');
var Session = require('../models/Session');
var RefreshToken = require('../models/RefreshToken');
var MfaCode = require('../models/MfaCode');
var PasswordReset = require('../models/PasswordReset');
var auth = require('../middleware/auth');
var emailService = require('../services/emailService');
var pushService = require('../services/pushService');
var limites = require('../middleware/limites');
var logger = require('../config/logger');
var { VERSION_AVISO } = require('../config/aviso');

// Rate limit estricto para login
var loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { error: 'Demasiados intentos. Espera 15 minutos.' },
  standardHeaders: true,
  legacyHeaders: false,
  validate: false
});

// Rate limit separado para recuperación de contraseña
var recoveryLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: { error: 'Demasiadas solicitudes de recuperación. Espera 1 hora.' },
  standardHeaders: true,
  legacyHeaders: false,
  validate: false
});

// true si todos los valores son textos no vacíos. Los datos del body pueden
// llegar como objetos o listas (ej. intentos de inyección): se rechazan con 400.
function sonTextos() {
  for (var i = 0; i < arguments.length; i++) {
    if (typeof arguments[i] !== 'string' || arguments[i].trim() === '') return false;
  }
  return true;
}

// Generar código OTP de 6 dígitos
function generarOTP() {
  return String(crypto.randomInt(100000, 1000000)); // generador seguro
}

// Generar token único seguro
function generarToken() {
  return crypto.randomBytes(32).toString('hex');
}

// Detectar dispositivo desde User-Agent
function detectarDispositivo(userAgent, cliente) {
  // La app móvil envía el encabezado X-Cliente (su User-Agent es "okhttp")
  if (cliente && /^mobile/i.test(cliente)) {
    return /android/i.test(cliente) ? 'App móvil (Android)' : 'App móvil';
  }
  if (!userAgent) return 'Desconocido';
  if (/mobile/i.test(userAgent)) return 'Móvil';
  if (/tablet/i.test(userAgent)) return 'Tablet';
  return 'Computadora';
}

// Duración del refresh token: web 7 días (30 con "Recordarme"), app móvil 90 días
var DIAS_REFRESH_WEB = 7;
var DIAS_REFRESH_RECORDAR = 30;
var DIAS_REFRESH_MOVIL = 90;

function diasRefreshSegunCliente(req) {
  var body = req.body || {};
  if (body.cliente === 'mobile') return DIAS_REFRESH_MOVIL;
  if (body.recordar === true) return DIAS_REFRESH_RECORDAR;
  return DIAS_REFRESH_WEB;
}

// Generar par de tokens (access + refresh)
async function generarTokens(usuario, req, diasRefresh) {
  diasRefresh = diasRefresh || DIAS_REFRESH_WEB;
  var tokenId = crypto.randomUUID();
  var ahora = new Date();
  var expAccess = new Date(ahora.getTime() + 15 * 60 * 1000);    // 15 min
  var expRefresh = new Date(ahora.getTime() + diasRefresh * 24 * 60 * 60 * 1000);

  // Access token con jti para revocación
  var accessToken = jwt.sign(
    { id: usuario._id, email: usuario.email, rol: usuario.rol, jti: tokenId },
    process.env.JWT_SECRET,
    { expiresIn: '15m' }
  );

  // Crear sesión en BD
  var sesion = await Session.create({
    usuarioId: usuario._id,
    tokenId: tokenId,
    ip: req.ip || req.connection.remoteAddress,
    userAgent: req.headers['user-agent'] || '',
    dispositivo: detectarDispositivo(req.headers['user-agent'], req.headers['x-cliente']),
    expiracion: expRefresh
  });

  // Refresh token
  var refreshTokenStr = generarToken();
  await RefreshToken.create({
    usuarioId: usuario._id,
    token: refreshTokenStr,
    sessionId: sesion._id,
    duracionDias: diasRefresh,
    expiracion: expRefresh
  });

  return { accessToken, refreshToken: refreshTokenStr, sesionId: sesion._id };
}

/* ── REGISTRO DE CLIENTES (app móvil) ─────────────────────
   La cuenta nace con rol "user" (cliente) y SIN verificar.
   Las cotizaciones se ligan por correo, así que primero hay que
   demostrar que el correo es suyo con un código de 6 dígitos;
   si no, cualquiera vería las cotizaciones de otra persona.
   El consentimiento del aviso de privacidad es obligatorio y
   queda guardado (versión, fecha, IP). */
var EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Devuelve false si el correo no se pudo enviar (ej. el proveedor lo rechazó)
async function enviarCodigoVerificacion(usuario) {
  await MfaCode.deleteMany({ usuarioId: usuario._id, tipo: 'verificar_email' });
  var otp = generarOTP();
  await MfaCode.create({ usuarioId: usuario._id, codigo: otp, tipo: 'verificar_email' });
  var resultado = await emailService.enviarVerificacionCorreo(usuario.email, otp, usuario.nombre);
  return !!(resultado && resultado.enviado);
}

var NO_SE_ENVIO = 'No pudimos enviar el código a ese correo. Revisa que esté bien escrito o usa otro correo.';

/* ── POST /api/auth/registro ─────────────────────────────── */
router.post('/registro', limites.registro, async function (req, res, next) {
  try {
    var { nombre, email, password, telefono, aceptaPrivacidad } = req.body;
    if (!sonTextos(nombre, email, password)) {
      return res.status(400).json({ error: 'Nombre, correo y contraseña son obligatorios.' });
    }
    nombre = nombre.trim();
    email = email.toLowerCase().trim();
    telefono = typeof telefono === 'string' ? telefono.replace(/\D/g, '') : '';

    if (nombre.length < 3) {
      return res.status(400).json({ error: 'El nombre debe tener al menos 3 caracteres.' });
    }
    if (!EMAIL_VALIDO.test(email)) {
      return res.status(400).json({ error: 'Correo electrónico inválido.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres.' });
    }
    if (telefono && telefono.length !== 10) {
      return res.status(400).json({ error: 'El teléfono debe tener 10 dígitos.' });
    }
    if (aceptaPrivacidad !== true) {
      return res.status(400).json({ error: 'Debes aceptar el aviso de privacidad.' });
    }

    var privacidad = { version: VERSION_AVISO, fecha: new Date(), ip: req.ip };
    var usuario = await Usuario.findOne({ email: email });

    if (usuario && usuario.emailVerificado !== false) {
      return res.status(409).json({ error: 'Ya existe una cuenta con ese correo. Inicia sesión.' });
    }

    if (usuario) {
      // Registro anterior sin verificar: nadie demostró ser dueño del
      // correo, así que se reemplazan los datos (evita "apartar" correos ajenos)
      usuario.nombre = nombre;
      usuario.password = password;
      usuario.telefono = telefono;
      usuario.privacidad = privacidad;
      await usuario.save();
    } else {
      usuario = await Usuario.create({
        nombre: nombre,
        email: email,
        password: password,
        telefono: telefono,
        rol: 'user',
        emailVerificado: false,
        privacidad: privacidad
      });
    }

    if (!(await enviarCodigoVerificacion(usuario))) {
      // La cuenta queda sin verificar; se puede registrar otra vez cuando se arregle
      logger.warn('Registro: no se pudo enviar el código', { context: { usuarioId: usuario._id } });
      return res.status(502).json({ error: NO_SE_ENVIO });
    }
    logger.info('Cuenta registrada (pendiente de verificar)', { context: { usuarioId: usuario._id } });

    res.status(201).json({
      data: { mensaje: 'Te enviamos un código a tu correo para activar tu cuenta.', email: usuario.email }
    });
  } catch (err) {
    // Dos registros al mismo tiempo con el mismo correo (índice único)
    if (err && err.code === 11000) {
      return res.status(409).json({ error: 'Ya existe una cuenta con ese correo. Inicia sesión.' });
    }
    next(err);
  }
});

/* ── POST /api/auth/registro/verificar ───────────────────── */
router.post('/registro/verificar', limites.verificarCodigo, async function (req, res, next) {
  try {
    var { email, codigo } = req.body;
    if (!sonTextos(email, codigo)) {
      return res.status(400).json({ error: 'Correo y código son obligatorios.' });
    }
    var incorrecto = { error: 'Código incorrecto o expirado.' };

    var usuario = await Usuario.findOne({ email: email.toLowerCase().trim(), emailVerificado: false });
    if (!usuario) return res.status(400).json(incorrecto);

    var doc = await MfaCode.findOne({ usuarioId: usuario._id, tipo: 'verificar_email', usado: false });
    if (!doc) return res.status(400).json(incorrecto);

    // Máximo 3 intentos por código
    doc.intentos = (doc.intentos || 0) + 1;
    if (doc.intentos > 3) {
      await MfaCode.deleteOne({ _id: doc._id });
      return res.status(429).json({ error: 'Demasiados intentos. Pide un código nuevo.' });
    }
    if (doc.codigo !== codigo.trim()) {
      await doc.save();
      return res.status(400).json(incorrecto);
    }

    await MfaCode.deleteOne({ _id: doc._id });
    usuario.emailVerificado = true;
    await usuario.save();

    logger.info('Correo verificado', { context: { usuarioId: usuario._id } });
    res.json({ data: { mensaje: 'Tu cuenta está activa. Ya puedes iniciar sesión.' } });
  } catch (err) { next(err); }
});

/* ── POST /api/auth/registro/reenviar ────────────────────── */
router.post('/registro/reenviar', limites.solicitarCodigo, async function (req, res, next) {
  try {
    var { email } = req.body;
    // Misma respuesta exista o no la cuenta (no revelar correos registrados)
    var respuesta = { data: { mensaje: 'Si hay una cuenta pendiente con ese correo, te enviamos un código nuevo.' } };
    if (!sonTextos(email)) return res.json(respuesta);

    var usuario = await Usuario.findOne({ email: email.toLowerCase().trim(), emailVerificado: false });
    if (usuario) await enviarCodigoVerificacion(usuario);
    res.json(respuesta);
  } catch (err) { next(err); }
});

/* ── POST /api/auth/login ──────────────────────────────────── */
router.post('/login', loginLimiter, async function (req, res, next) {
  try {
    var { email, password } = req.body;
    if (!sonTextos(email, password)) {
      return res.status(400).json({ error: 'Email y contraseña son obligatorios.' });
    }

    var usuario = await Usuario.findOne({ email: email.toLowerCase().trim() });
    if (!usuario || !usuario.activo) {
      return res.status(401).json({ error: 'Credenciales inválidas.' });
    }

    // Verificar bloqueo por fuerza bruta
    if (usuario.estaBloqueado()) {
      var minutosRestantes = Math.ceil((usuario.bloqueadoHasta - new Date()) / 60000);
      return res.status(429).json({
        error: 'Cuenta bloqueada por demasiados intentos. Espera ' + minutosRestantes + ' minutos.'
      });
    }

    var passwordValido = await usuario.compararPassword(password);
    if (!passwordValido) {
      // Incrementar intentos fallidos
      usuario.intentosFallidos = (usuario.intentosFallidos || 0) + 1;
      if (usuario.intentosFallidos >= 5) {
        usuario.bloqueadoHasta = new Date(Date.now() + 15 * 60 * 1000); // 15 min
        usuario.intentosFallidos = 0;
        logger.warn('Cuenta bloqueada por fuerza bruta', { context: { email } });
      }
      await usuario.save();
      return res.status(401).json({ error: 'Credenciales inválidas.' });
    }

    // Resetear intentos fallidos
    usuario.intentosFallidos = 0;
    usuario.bloqueadoHasta = null;
    await usuario.save();

    // Cuenta de cliente sin verificar: mandar código y pedir verificación
    if (usuario.emailVerificado === false) {
      var enviado = await enviarCodigoVerificacion(usuario);
      return res.status(403).json({
        error: enviado ? 'Primero verifica tu correo. Te enviamos un código nuevo.' : NO_SE_ENVIO,
        verificacionPendiente: true,
        email: usuario.email
      });
    }

    // Si tiene MFA activo → enviar OTP y esperar verificación
    if (usuario.mfaActivo) {
      // Eliminar códigos anteriores del mismo usuario
      await MfaCode.deleteMany({ usuarioId: usuario._id, tipo: 'login' });

      var otp = generarOTP();
      await MfaCode.create({ usuarioId: usuario._id, codigo: otp, tipo: 'login' });
      await emailService.enviarCodigoMFA(usuario.email, otp);

      logger.info('MFA requerido — OTP enviado', { context: { email, usuarioId: usuario._id } });

      return res.json({
        data: {
          mfaRequerido: true,
          usuarioId: usuario._id,
          mensaje: 'Se envió un código de verificación a tu correo electrónico.'
        }
      });
    }

    // Sin MFA → generar tokens directamente
    var tokens = await generarTokens(usuario, req, diasRefreshSegunCliente(req));
    usuario.ultimoLogin = new Date();
    await usuario.save();

    logger.info('Login exitoso', { context: { email, rol: usuario.rol } });

    res.json({
      data: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        usuario: {
          id: usuario._id,
          nombre: usuario.nombre,
          email: usuario.email,
          rol: usuario.rol,
          mfaActivo: usuario.mfaActivo,
          preferencias: usuario.preferencias
        }
      }
    });
  } catch (err) { next(err); }
});

/* ── POST /api/auth/mfa/verificar ──────────────────────────── */
router.post('/mfa/verificar', limites.verificarCodigo, async function (req, res, next) {
  try {
    var { usuarioId, codigo } = req.body;
    if (!sonTextos(usuarioId, String(codigo || '')) || !/^[a-f0-9]{24}$/i.test(usuarioId)) {
      return res.status(400).json({ error: 'usuarioId y código son obligatorios.' });
    }

    var mfaDoc = await MfaCode.findOne({ usuarioId, tipo: 'login', usado: false });
    if (!mfaDoc) {
      return res.status(400).json({ error: 'Código expirado o inválido. Inicia sesión de nuevo.' });
    }

    // Limitar intentos
    mfaDoc.intentos = (mfaDoc.intentos || 0) + 1;
    if (mfaDoc.intentos > 3) {
      await MfaCode.deleteOne({ _id: mfaDoc._id });
      return res.status(429).json({ error: 'Demasiados intentos. Solicita un nuevo código.' });
    }

    if (mfaDoc.codigo !== String(codigo).trim()) {
      await mfaDoc.save();
      return res.status(401).json({ error: 'Código incorrecto.' });
    }

    mfaDoc.usado = true;
    await mfaDoc.save();

    var usuario = await Usuario.findById(usuarioId);
    if (!usuario || !usuario.activo) {
      return res.status(401).json({ error: 'Usuario no disponible.' });
    }

    var tokens = await generarTokens(usuario, req, diasRefreshSegunCliente(req));
    usuario.ultimoLogin = new Date();
    await usuario.save();

    logger.info('MFA verificado — Login completo', { context: { usuarioId } });

    res.json({
      data: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        usuario: {
          id: usuario._id,
          nombre: usuario.nombre,
          email: usuario.email,
          rol: usuario.rol,
          mfaActivo: usuario.mfaActivo,
          preferencias: usuario.preferencias
        }
      }
    });
  } catch (err) { next(err); }
});

/* ── POST /api/auth/refresh ────────────────────────────────── */
router.post('/refresh', async function (req, res, next) {
  try {
    var { refreshToken } = req.body;
    if (!sonTextos(refreshToken)) {
      return res.status(400).json({ error: 'Refresh token requerido.' });
    }

    var rtDoc = await RefreshToken.findOne({ token: refreshToken, usado: false });
    if (!rtDoc || rtDoc.expiracion < new Date()) {
      return res.status(401).json({ error: 'Refresh token inválido o expirado.' });
    }

    // Invalidar el refresh token usado (rotación)
    rtDoc.usado = true;
    await rtDoc.save();

    // Desactivar la sesión anterior
    await Session.findByIdAndUpdate(rtDoc.sessionId, { activa: false });

    var usuario = await Usuario.findById(rtDoc.usuarioId);
    if (!usuario || !usuario.activo) {
      return res.status(401).json({ error: 'Usuario no disponible.' });
    }

    // Generar nuevos tokens (misma duración que el refresh token anterior)
    var tokens = await generarTokens(usuario, req, rtDoc.duracionDias);

    logger.info('Tokens renovados', { context: { usuarioId: usuario._id } });

    res.json({
      data: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken
      }
    });
  } catch (err) { next(err); }
});

/* ── POST /api/auth/logout ─────────────────────────────────── */
router.post('/logout', auth, async function (req, res, next) {
  try {
    // Revocar sesión actual y su refresh token (si no, el refresh token
    // podría crear una sesión nueva después del logout)
    if (req.tokenId) {
      var sesionActual = await Session.findOneAndUpdate({ tokenId: req.tokenId }, { activa: false });
      if (sesionActual) {
        await RefreshToken.updateMany({ sessionId: sesionActual._id }, { usado: true });
      }
    }

    logger.info('Logout exitoso', { context: { usuarioId: req.usuario._id } });
    res.json({ data: { mensaje: 'Sesión cerrada correctamente.' } });
  } catch (err) { next(err); }
});

/* ── GET /api/auth/me ──────────────────────────────────────── */
/* ── GET /api/auth/aviso ───────────────────────────────────
   ¿El usuario ya aceptó la versión actual del aviso de privacidad?
   La web y la app lo preguntan después del login. */
router.get('/aviso', auth, function (req, res) {
  var p = req.usuario.privacidad || {};
  res.json({
    data: {
      version: VERSION_AVISO,
      aceptadoVersion: p.version || null,
      aceptadoFecha: p.fecha || null,
      pendiente: p.version !== VERSION_AVISO
    }
  });
});

/* ── POST /api/auth/aviso/aceptar ───────────────────────────
   Guarda quién aceptó, cuándo, qué versión y desde qué IP. */
router.post('/aviso/aceptar', auth, async function (req, res, next) {
  try {
    var privacidad = { version: VERSION_AVISO, fecha: new Date(), ip: req.ip };
    await Usuario.updateOne({ _id: req.usuario._id }, { privacidad: privacidad });
    logger.info('Aviso de privacidad aceptado', {
      context: { usuarioId: req.usuario._id, version: VERSION_AVISO }
    });
    res.json({ data: { version: VERSION_AVISO, pendiente: false } });
  } catch (err) { next(err); }
});

router.get('/me', auth, function (req, res) {
  res.json({
    data: {
      id: req.usuario._id,
      nombre: req.usuario.nombre,
      email: req.usuario.email,
      rol: req.usuario.rol,
      mfaActivo: req.usuario.mfaActivo,
      telefono: req.usuario.telefono,
      preferencias: req.usuario.preferencias,
      ultimoLogin: req.usuario.ultimoLogin
    }
  });
});

/* ── POST /api/auth/password/solicitar ────────────────────── */
router.post('/password/solicitar', recoveryLimiter, async function (req, res, next) {
  try {
    var { email, metodo } = req.body;
    // metodo: 'email' | 'sms' | 'llamada'
    var metodoValido = ['email', 'sms', 'llamada'].includes(metodo) ? metodo : 'email';

    // Respuesta genérica por seguridad (no revelar si existe el email)
    var respuestaGenerica = { data: { mensaje: 'Si el correo existe, recibirás instrucciones.' } };
    if (!sonTextos(email)) return res.json(respuestaGenerica);

    var usuario = await Usuario.findOne({ email: email.toLowerCase().trim() });

    if (!usuario || !usuario.activo) {
      return res.json(respuestaGenerica);
    }

    // Eliminar tokens anteriores
    await PasswordReset.deleteMany({ usuarioId: usuario._id });

    var token = generarToken();
    await PasswordReset.create({ usuarioId: usuario._id, token, tipo: metodoValido });

    if (metodoValido === 'email') {
      await emailService.enviarRecuperacion(usuario.email, token, usuario.nombre);
    } else if (metodoValido === 'sms') {
      var otp = generarOTP();
      // Guardamos el OTP como token para validarlo después
      await PasswordReset.findOneAndUpdate({ token }, { token: otp });
      await emailService.enviarSMS(usuario.telefono || usuario.email, otp);
    } else if (metodoValido === 'llamada') {
      var otpVoz = generarOTP();
      await PasswordReset.findOneAndUpdate({ token }, { token: otpVoz });
      await emailService.enviarLlamada(usuario.telefono || usuario.email, otpVoz);
    }

    logger.info('Recuperación de contraseña solicitada', { context: { email, metodo: metodoValido } });
    res.json(respuestaGenerica);
  } catch (err) { next(err); }
});

/* ── POST /api/auth/password/reset ────────────────────────── */
router.post('/password/reset', async function (req, res, next) {
  try {
    var { token, nuevaPassword } = req.body;
    if (!sonTextos(token, nuevaPassword)) {
      return res.status(400).json({ error: 'Token y nueva contraseña son obligatorios.' });
    }

    if (nuevaPassword.length < 8) {
      return res.status(400).json({ error: 'La contraseña debe tener mínimo 8 caracteres.' });
    }

    var resetDoc = await PasswordReset.findOne({ token, usado: false });
    if (!resetDoc) {
      return res.status(400).json({ error: 'Token inválido o expirado.' });
    }

    var usuario = await Usuario.findById(resetDoc.usuarioId);
    if (!usuario) {
      return res.status(400).json({ error: 'Usuario no encontrado.' });
    }

    usuario.password = nuevaPassword;
    await usuario.save();

    // Invalidar token
    resetDoc.usado = true;
    await resetDoc.save();

    // Cerrar todas las sesiones activas por seguridad
    await Session.updateMany({ usuarioId: usuario._id }, { activa: false });

    logger.info('Contraseña restablecida', { context: { usuarioId: usuario._id } });
    res.json({ data: { mensaje: 'Contraseña actualizada correctamente. Inicia sesión de nuevo.' } });
  } catch (err) { next(err); }
});

/* ── POST /api/auth/password/cambiar ──────────────────────── */
router.post('/password/cambiar', auth, async function (req, res, next) {
  try {
    var { passwordActual, nuevaPassword } = req.body;
    if (!sonTextos(passwordActual, nuevaPassword)) {
      return res.status(400).json({ error: 'Contraseña actual y nueva son obligatorias.' });
    }

    var usuario = await Usuario.findById(req.usuario._id);
    var valido = await usuario.compararPassword(passwordActual);
    if (!valido) {
      return res.status(401).json({ error: 'Contraseña actual incorrecta.' });
    }

    if (nuevaPassword.length < 8) {
      return res.status(400).json({ error: 'La contraseña debe tener mínimo 8 caracteres.' });
    }

    usuario.password = nuevaPassword;
    await usuario.save();

    logger.info('Contraseña cambiada', { context: { usuarioId: usuario._id } });
    res.json({ data: { mensaje: 'Contraseña actualizada correctamente.' } });
  } catch (err) { next(err); }
});

/* ── POST /api/auth/pregunta-secreta ──────────────────────── */
router.post('/pregunta-secreta', auth, async function (req, res, next) {
  try {
    var { pregunta, respuesta } = req.body;
    if (!sonTextos(pregunta, respuesta)) {
      return res.status(400).json({ error: 'Pregunta y respuesta son obligatorias.' });
    }

    var salt = await bcrypt.genSalt(10);
    var respuestaHash = await bcrypt.hash(respuesta.toLowerCase().trim(), salt);

    await Usuario.findByIdAndUpdate(req.usuario._id, {
      preguntaSecreta: { pregunta, respuestaHash }
    });

    res.json({ data: { mensaje: 'Pregunta secreta guardada.' } });
  } catch (err) { next(err); }
});

/* ── POST /api/auth/pregunta-secreta/verificar ────────────── */
router.post('/pregunta-secreta/verificar', recoveryLimiter, async function (req, res, next) {
  try {
    var { email, respuesta } = req.body;
    if (!sonTextos(email, respuesta)) {
      return res.status(400).json({ error: 'Email y respuesta son obligatorios.' });
    }
    var usuario = await Usuario.findOne({ email: email.toLowerCase().trim() })
      .select('+preguntaSecreta');

    if (!usuario || !usuario.preguntaSecreta || !usuario.preguntaSecreta.respuestaHash) {
      return res.status(400).json({ error: 'No se encontró pregunta secreta configurada.' });
    }

    var valido = await bcrypt.compare(respuesta.toLowerCase().trim(), usuario.preguntaSecreta.respuestaHash);
    if (!valido) {
      return res.status(401).json({ error: 'Respuesta incorrecta.' });
    }

    // Generar token de reset
    var token = generarToken();
    await PasswordReset.create({ usuarioId: usuario._id, token, tipo: 'pregunta_secreta' });

    res.json({ data: { token, mensaje: 'Respuesta correcta. Ahora puedes cambiar tu contraseña.' } });
  } catch (err) { next(err); }
});

/* ── POST /api/auth/push-token ──────────────────────────────
   La app móvil registra su token de notificaciones.
   Un dispositivo pertenece a un solo usuario: si otro usuario
   tenía ese token, se le quita. Máximo 10 dispositivos. */
router.post('/push-token', auth, async function (req, res, next) {
  try {
    var token = req.body && req.body.token;
    if (!pushService.esTokenExpo(token)) {
      return res.status(400).json({ error: 'Token de notificaciones inválido.' });
    }

    await Usuario.updateMany({ _id: { $ne: req.usuario._id } }, { $pull: { pushTokens: token } });
    await Usuario.updateOne({ _id: req.usuario._id }, { $pull: { pushTokens: token } });
    await Usuario.updateOne(
      { _id: req.usuario._id },
      { $push: { pushTokens: { $each: [token], $slice: -10 } } }
    );

    res.json({ data: { mensaje: 'Notificaciones activadas en este dispositivo.' } });
  } catch (err) { next(err); }
});

/* ── DELETE /api/auth/push-token ────────────────────────────
   Al cerrar sesión, la app deja de recibir notificaciones. */
router.delete('/push-token', auth, async function (req, res, next) {
  try {
    var token = req.body && req.body.token;
    if (token) {
      await Usuario.updateOne({ _id: req.usuario._id }, { $pull: { pushTokens: token } });
    }
    res.json({ data: { mensaje: 'Notificaciones desactivadas en este dispositivo.' } });
  } catch (err) { next(err); }
});

module.exports = router;
