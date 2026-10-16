/* ============================================
   DREAM DAY — Rutas: Admin Usuarios
   Práctica 3 — RBAC + gestión de usuarios
   
   GET  /api/admin/usuarios      — Listar (superadmin)
   POST /api/admin/usuarios      — Crear  (superadmin)
   PATCH /api/admin/usuarios/:id — Editar (superadmin)
   DELETE /api/admin/usuarios/:id — Eliminar (superadmin)
   ============================================ */

var express = require('express');
var router = express.Router();
var auth = require('../middleware/auth');
var { requireRol } = require('../middleware/auth');
var Usuario = require('../models/Usuario');
var Session = require('../models/Session');
var RefreshToken = require('../models/RefreshToken');
var logger = require('../config/logger');

router.use(auth);

/* ── GET /api/admin/usuarios ─────────────────────────────── */
router.get('/', requireRol('superadmin'), async function (req, res, next) {
  try {
    var usuarios = await Usuario.find({}).sort({ createdAt: -1 });
    res.json({ data: usuarios });
  } catch (err) { next(err); }
});

var ROLES = ['superadmin', 'admin', 'editor', 'user'];
var PASSWORD_MIN = 8;

/* ── POST /api/admin/usuarios ────────────────────────────── */
router.post('/', requireRol('superadmin'), async function (req, res, next) {
  try {
    var { nombre, email, password, rol } = req.body;
    if (!nombre || !email || !password) {
      return res.status(400).json({ error: 'Nombre, email y contraseña son obligatorios.' });
    }
    if (String(nombre).trim().length < 2) {
      return res.status(400).json({ error: 'El nombre debe tener al menos 2 caracteres.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
      return res.status(400).json({ error: 'El email no es válido.' });
    }
    if (String(password).length < PASSWORD_MIN) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos ' + PASSWORD_MIN + ' caracteres.' });
    }
    if (rol && ROLES.indexOf(rol) === -1) {
      return res.status(400).json({ error: 'Rol inválido.' });
    }

    var existe = await Usuario.findOne({ email: email.toLowerCase().trim() });
    if (existe) return res.status(400).json({ error: 'Ya existe un usuario con ese email.' });

    var usuario = new Usuario({
      nombre: String(nombre).trim(),
      email: email.toLowerCase().trim(),
      password: password,
      rol: rol || 'editor'
    });
    await usuario.save();

    logger.info('Usuario creado', { context: { email: usuario.email, rol: usuario.rol, creadoPor: req.usuario._id } });
    res.status(201).json({ data: usuario });
  } catch (err) { next(err); }
});

/* ── PATCH /api/admin/usuarios/:id ───────────────────────── */
router.patch('/:id', requireRol('superadmin'), async function (req, res, next) {
  try {
    var { activo, rol } = req.body;
    var usuario = await Usuario.findById(req.params.id);
    if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado.' });

    if (rol !== undefined && ROLES.indexOf(rol) === -1) {
      return res.status(400).json({ error: 'Rol inválido.' });
    }

    // Un superadmin no puede quitarse a sí mismo el rol ni desactivarse:
    // si fuera el único, nadie podría volver a administrar usuarios.
    var esElMismo = String(usuario._id) === String(req.usuario._id);
    if (esElMismo && ((activo !== undefined && !activo) || (rol !== undefined && rol !== 'superadmin'))) {
      return res.status(400).json({ error: 'No puedes desactivarte ni quitarte el rol de superadmin a ti mismo.' });
    }

    // Siempre debe quedar al menos un superadmin activo
    var dejaDeSerSuperadmin = usuario.rol === 'superadmin' && usuario.activo &&
      ((activo !== undefined && !activo) || (rol !== undefined && rol !== 'superadmin'));
    if (dejaDeSerSuperadmin) {
      var otros = await Usuario.countDocuments({ rol: 'superadmin', activo: true, _id: { $ne: usuario._id } });
      if (otros === 0) {
        return res.status(400).json({ error: 'Debe quedar al menos un superadmin activo.' });
      }
    }

    var desactivando = activo !== undefined && !activo && usuario.activo;
    if (activo !== undefined) usuario.activo = !!activo;
    if (rol !== undefined) usuario.rol = rol;
    await usuario.save();

    // Al desactivar: cerrar sus sesiones y anular sus refresh tokens
    if (desactivando) {
      await Session.updateMany({ usuarioId: usuario._id, activa: true }, { activa: false });
      await RefreshToken.updateMany({ usuarioId: usuario._id, usado: false }, { usado: true });
    }

    logger.info('Usuario actualizado', {
      context: { usuarioId: usuario._id, activo: usuario.activo, rol: usuario.rol, por: req.usuario._id }
    });
    res.json({ data: usuario });
  } catch (err) { next(err); }
});

/* ── DELETE /api/admin/usuarios/:id ──────────────────────────
   Borra la cuenta y todo lo ligado a ella (sesiones, refresh tokens,
   códigos). Sirve también para el derecho ARCO de cancelación.
   Las cotizaciones NO se borran: son del negocio y se ligan por correo. */
var MfaCode = require('../models/MfaCode');
var PasswordReset = require('../models/PasswordReset');

router.delete('/:id', requireRol('superadmin'), async function (req, res, next) {
  try {
    if (!/^[a-f0-9]{24}$/.test(req.params.id)) {
      return res.status(400).json({ error: 'Usuario inválido.' });
    }
    var usuario = await Usuario.findById(req.params.id);
    if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado.' });

    if (String(usuario._id) === String(req.usuario._id)) {
      return res.status(400).json({ error: 'No puedes eliminar tu propia cuenta.' });
    }

    // Siempre debe quedar al menos un superadmin activo
    if (usuario.rol === 'superadmin' && usuario.activo) {
      var otros = await Usuario.countDocuments({ rol: 'superadmin', activo: true, _id: { $ne: usuario._id } });
      if (otros === 0) {
        return res.status(400).json({ error: 'Debe quedar al menos un superadmin activo.' });
      }
    }

    await Session.deleteMany({ usuarioId: usuario._id });
    await RefreshToken.deleteMany({ usuarioId: usuario._id });
    await MfaCode.deleteMany({ usuarioId: usuario._id });
    await PasswordReset.deleteMany({ usuarioId: usuario._id });
    await Usuario.deleteOne({ _id: usuario._id });

    logger.info('Usuario eliminado', {
      context: { usuarioId: usuario._id, rol: usuario.rol, por: req.usuario._id }
    });
    res.json({ data: { mensaje: 'Usuario eliminado.' } });
  } catch (err) { next(err); }
});

module.exports = router;
