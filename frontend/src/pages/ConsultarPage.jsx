/* ============================================
   DREAM DAY — Consultar Cotización
   Página pública: /mi-cotizacion
   
   Dos modos:
   1. Por código de referencia
   2. Por email con verificación de 6 dígitos
   ============================================ */
import { useState } from 'react';
import api from '../services/api';
import frontendLogger from '../utils/frontendLogger';
import { generarPdfCotizacion } from '../utils/generarPdfCotizacion';
import {
  Search, Calendar, Clock, Users, MapPin, Package,
  AlertCircle, CheckCircle, CheckCircle2, MessageCircle,
  XCircle, Download, Mail, Hash, ArrowLeft, Send, Shield
} from 'lucide-react';
import marca from '../config/marca';
import { revisarCambio, soportaNotificaciones, permisoActual, pedirPermiso, notificar } from '../utils/notificaciones';
import './ConsultarPage.css';

var ESTADOS_INFO = {
  pendiente: { icon: <Clock size={24} />, label: 'Pendiente', color: '#e67e22', mensaje: 'Tu solicitud está en revisión. Te contactaremos por WhatsApp.' },
  en_negociacion: { icon: <MessageCircle size={24} />, label: 'En negociación', color: '#3498db', mensaje: 'Estamos coordinando los detalles por WhatsApp.' },
  confirmada: { icon: <CheckCircle size={24} />, label: 'Confirmada', color: '#27ae60', mensaje: '¡Tu evento está confirmado! Los servicios han sido reservados.' },
  rechazada: { icon: <XCircle size={24} />, label: 'Rechazada', color: '#e74c3c', mensaje: 'Esta cotización fue rechazada.' },
  cancelada: { icon: <XCircle size={24} />, label: 'Cancelada', color: '#95a5a6', mensaje: 'Esta cotización fue cancelada.' },
  conflicto: { icon: <AlertCircle size={24} />, label: 'En revisión', color: '#8e44ad', mensaje: 'Te contactaremos para ofrecerte alternativas.' },
  completada: { icon: <CheckCircle2 size={24} />, label: 'Completada', color: '#16a085', mensaje: '¡Tu evento ya se realizó! Gracias por confiar en ' + marca.nombre + '.' }
};

function ConsultarPage() {
  var [modo, setModo] = useState('selector');
  var [codigoBusqueda, setCodigoBusqueda] = useState('');
  var [cotizacion, setCotizacion] = useState(null);
  var [email, setEmail] = useState('');
  var [codigoVerificacion, setCodigoVerificacion] = useState('');
  var [cotizaciones, setCotizaciones] = useState([]);
  var [cotizacionSeleccionada, setCotizacionSeleccionada] = useState(null);
  var [cargando, setCargando] = useState(false);
  var [error, setError] = useState('');
  var [mensajeExito, setMensajeExito] = useState('');
  var [permisoNotif, setPermisoNotif] = useState(permisoActual());

  async function activarNotificaciones(cot) {
    var r = await pedirPermiso();
    setPermisoNotif(r);
    if (r === 'granted') {
      notificar('Notificaciones activadas', 'Te avisaremos cuando cambie el estado de ' + cot.codigoReferencia + '.', '/mi-cotizacion');
    }
  }

  async function buscarPorCodigo(e) {
    if (e) e.preventDefault();
    if (!codigoBusqueda.trim()) return;
    setCargando(true); setError(''); setCotizacion(null);
    try {
      var res = await api.get('/cotizaciones/consultar/' + codigoBusqueda.trim());
      setCotizacion(res.data.data);
      revisarCambio(res.data.data);
    } catch (err) {
      setError(err.response?.data?.error || 'No se encontró la cotización');
    } finally { setCargando(false); }
  }

  async function solicitarCodigo(e) {
    if (e) e.preventDefault();
    if (!email.trim()) return;
    setCargando(true); setError(''); setMensajeExito('');
    try {
      // El backend responde igual exista o no el correo (privacidad)
      await api.post('/cotizaciones/solicitar-acceso', { email: email.trim() });
      setMensajeExito('Si hay cotizaciones con ' + email.trim() + ', te enviamos un código. Revisa tu correo.');
      setModo('verificar');
    } catch (err) {
      setError(err.response?.data?.error || 'Error al enviar el código');
    } finally { setCargando(false); }
  }

  async function verificarCodigo(e) {
    if (e) e.preventDefault();
    if (!codigoVerificacion.trim()) return;
    setCargando(true); setError('');
    try {
      var res = await api.post('/cotizaciones/verificar-acceso', { email: email.trim(), codigo: codigoVerificacion.trim() });
      setCotizaciones(res.data.data);
      (res.data.data || []).forEach(revisarCambio);
      setModo('lista');
    } catch (err) {
      setError(err.response?.data?.error || 'Código incorrecto');
    } finally { setCargando(false); }
  }

  function formatearFecha(fecha) {
    if (!fecha) return '—';
    try { return new Date(fecha + 'T12:00:00').toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); }
    catch (e) { return fecha; }
  }

  function volver() {
    setModo('selector'); setCotizacion(null); setCotizaciones([]); setCotizacionSeleccionada(null);
    setError(''); setMensajeExito(''); setCodigoBusqueda(''); setEmail(''); setCodigoVerificacion('');
  }

  function renderDetalle(cot) {
    var info = ESTADOS_INFO[cot.estado] || ESTADOS_INFO.pendiente;
    var evento = cot.evento || {};
    var servicios = cot.servicios || [];
    return (
      <div className="consultar-resultado">
        <div className="consultar-estado-card" style={{ borderLeftColor: info.color }}>
          <div className="consultar-estado-header" style={{ color: info.color }}>
            {info.icon}
            <div>
              <strong>{cot.codigoReferencia}</strong>
              <span className="consultar-estado-label" style={{ color: info.color }}>{info.label}</span>
            </div>
          </div>
          <p className="consultar-estado-msg">{info.mensaje}</p>
          {soportaNotificaciones() && permisoNotif === 'default' && (
            <button type="button" className="consultar-btn-notif" onClick={function () { activarNotificaciones(cot); }}>
              🔔 Avisarme cuando cambie el estado
            </button>
          )}
        </div>

        <div className="consultar-detalles-card">
          <h3 className="consultar-card-title">Detalles del evento</h3>
          <div className="consultar-info-list">
            <div className="consultar-info-item"><Calendar size={16} /><span>{formatearFecha(evento.fecha)}</span></div>
            <div className="consultar-info-item"><Clock size={16} /><span>{evento.horaInicio ? evento.horaInicio + ' hrs' : '—'}</span></div>
            <div className="consultar-info-item"><Users size={16} /><span>{evento.personas ? evento.personas + ' personas' : '—'}</span></div>
            {evento.ubicacion && <div className="consultar-info-item"><MapPin size={16} /><span>{evento.ubicacion}</span></div>}
          </div>
        </div>

        {servicios.length > 0 && (
          <div className="consultar-detalles-card">
            <h3 className="consultar-card-title">Servicios</h3>
            <div className="consultar-servicios-list">
              {servicios.map(function (s, i) {
                return (
                  <div key={i} className="consultar-servicio-item">
                    <Package size={14} />
                    <div className="consultar-servicio-info">
                      <span className="consultar-servicio-nombre">{s.nombre || 'Servicio'}</span>
                      {s.piezas && <span className="consultar-servicio-piezas">{s.piezas} {s.unidad || 'piezas'}</span>}
                      {(s.horaEntrega || s.horaRecoger) && (
                        <span className="consultar-servicio-horarios"><Clock size={11} /> Entrega: {s.horaEntrega || '—'} · Recoger: {s.horaRecoger || '—'}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <button className="consultar-pdf" onClick={function () { try { generarPdfCotizacion(cot, 'cliente'); } catch (e) {} }}>
          <Download size={18} /> Descargar PDF
        </button>
        <a href={'https://wa.me/524492870267?text=Hola!%20Consulta%20sobre%20cotización%20' + cot.codigoReferencia} target="_blank" rel="noopener noreferrer" className="consultar-whatsapp">
          💬 Contactar por WhatsApp
        </a>
      </div>
    );
  }

  return (
    <div className="consultar-page">
      <h1 className="consultar-titulo">Mis Cotizaciones</h1>
      <p className="consultar-subtitulo">Consulta el estado de tus solicitudes</p>

      {modo === 'selector' && (
        <div className="consultar-selector">
          <button className="consultar-modo-btn" onClick={function () { setModo('codigo'); setError(''); }}>
            <Hash size={24} />
            <div><strong>Buscar por código</strong><span>Tengo el código de mi cotización</span></div>
          </button>
          <button className="consultar-modo-btn" onClick={function () { setModo('email'); setError(''); }}>
            <Mail size={24} />
            <div><strong>Buscar por email</strong><span>Ver todas mis cotizaciones</span></div>
          </button>
        </div>
      )}

      {modo === 'codigo' && !cotizacion && (
        <div className="consultar-form-card">
          <button className="consultar-volver" onClick={volver}><ArrowLeft size={18} /> Volver</button>
          <form onSubmit={buscarPorCodigo} className="consultar-form">
            <label>Código de referencia</label>
            <div className="consultar-input-row">
              <input type="text" value={codigoBusqueda} onChange={function (e) { setCodigoBusqueda(e.target.value.toUpperCase()); }} placeholder="Ej. DD2604-D25A" autoFocus />
              <button type="submit" disabled={cargando || !codigoBusqueda.trim()}>{cargando ? '...' : <Search size={20} />}</button>
            </div>
          </form>
          {error && <p className="consultar-error"><AlertCircle size={14} /> {error}</p>}
        </div>
      )}

      {modo === 'codigo' && cotizacion && (
        <div>
          <button className="consultar-volver" onClick={function () { setCotizacion(null); }}><ArrowLeft size={18} /> Buscar otra</button>
          {renderDetalle(cotizacion)}
        </div>
      )}

      {modo === 'email' && (
        <div className="consultar-form-card">
          <button className="consultar-volver" onClick={volver}><ArrowLeft size={18} /> Volver</button>
          <form onSubmit={solicitarCodigo} className="consultar-form">
            <label><Mail size={16} /> Tu email</label>
            <p className="consultar-form-hint">Te enviaremos un código de verificación.</p>
            <div className="consultar-input-row">
              <input type="email" value={email} onChange={function (e) { setEmail(e.target.value); }} placeholder="tu@email.com" autoFocus />
              <button type="submit" disabled={cargando || !email.trim()}>{cargando ? '...' : <Send size={20} />}</button>
            </div>
          </form>
          {error && <p className="consultar-error"><AlertCircle size={14} /> {error}</p>}
        </div>
      )}

      {modo === 'verificar' && (
        <div className="consultar-form-card">
          <button className="consultar-volver" onClick={function () { setModo('email'); setError(''); }}><ArrowLeft size={18} /> Cambiar email</button>
          <div className="consultar-verificar-header"><Shield size={24} /><div><strong>Verificación</strong><span>Código enviado a <strong>{email}</strong></span></div></div>
          <form onSubmit={verificarCodigo} className="consultar-form">
            <label>Código de 6 dígitos</label>
            <div className="consultar-input-row">
              <input type="text" value={codigoVerificacion} onChange={function (e) { setCodigoVerificacion(e.target.value.replace(/\D/g, '').substring(0, 6)); }} placeholder="000000" maxLength="6" autoFocus className="consultar-input-codigo" />
              <button type="submit" disabled={cargando || codigoVerificacion.length < 6}>{cargando ? '...' : 'Verificar'}</button>
            </div>
          </form>
          {mensajeExito && <p className="consultar-exito"><CheckCircle size={14} /> {mensajeExito}</p>}
          {error && <p className="consultar-error"><AlertCircle size={14} /> {error}</p>}
          <button className="consultar-reenviar" onClick={solicitarCodigo} disabled={cargando}>Reenviar código</button>
        </div>
      )}

      {modo === 'lista' && !cotizacionSeleccionada && (
        <div>
          <button className="consultar-volver" onClick={volver}><ArrowLeft size={18} /> Volver</button>
          <p className="consultar-lista-info">{cotizaciones.length} cotización(es) para <strong>{email}</strong></p>
          <div className="consultar-lista">
            {cotizaciones.map(function (cot, idx) {
              var info = ESTADOS_INFO[cot.estado] || ESTADOS_INFO.pendiente;
              return (
                <button key={idx} className="consultar-lista-item" onClick={function () { setCotizacionSeleccionada(cot); }}>
                  <div className="consultar-lista-left">
                    <strong>{cot.codigoReferencia}</strong>
                    <span className="consultar-lista-fecha"><Calendar size={12} /> {formatearFecha(cot.evento.fecha)}</span>
                    <span className="consultar-lista-servicios">{cot.servicios.map(function (s) { return s.nombre; }).join(', ')}</span>
                  </div>
                  <span className="consultar-lista-badge" style={{ background: info.color + '18', color: info.color }}>{info.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {modo === 'lista' && cotizacionSeleccionada && (
        <div>
          <button className="consultar-volver" onClick={function () { setCotizacionSeleccionada(null); }}><ArrowLeft size={18} /> Volver a la lista</button>
          {renderDetalle(cotizacionSeleccionada)}
        </div>
      )}
    </div>
  );
}

export default ConsultarPage;
