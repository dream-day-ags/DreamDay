import { useState, useEffect } from 'react';
import { adminService } from '../../services/adminService';
import frontendLogger from '../../utils/frontendLogger';
import { showToast } from '../../utils/toast';
import {
  Calendar,
  Lock,
  Unlock,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import './DisponibilidadAdminPage.css';

var DIAS_SEMANA = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
var MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

export default function DisponibilidadAdminPage() {
  var hoy = new Date();
  var [anio, setAnio] = useState(hoy.getFullYear());
  var [mes, setMes] = useState(hoy.getMonth() + 1);
  var [servicios, setServicios] = useState([]);
  var [servicioSeleccionado, setServicioSeleccionado] = useState('');
  var [calendario, setCalendario] = useState({}); // { 'YYYY-MM-DD': { bloqueo, ocupados, pendientes } }
  var [bloqueos, setBloqueos] = useState([]); // [servicio] (para la capacidad diaria)
  var [loading, setLoading] = useState(false);
  var [loadingServicios, setLoadingServicios] = useState(true);
  var [diaSeleccionado, setDiaSeleccionado] = useState(null);
  var [motivo, setMotivo] = useState('');
  var [actionLoading, setActionLoading] = useState(false);

  // Cargar servicios
  useEffect(function () {
    var cargar = async function () {
      try {
        var res = await adminService.getServicios();
        var lista = res.data.data || res.data.servicios || res.data || [];
        setServicios(Array.isArray(lista) ? lista : []);
        if (lista.length > 0) {
          setServicioSeleccionado(lista[0]._id);
        }
      } catch (err) {
        frontendLogger.error('Error cargando servicios admin', { error: err.message });
      } finally {
        setLoadingServicios(false);
      }
    };
    cargar();
  }, []);

  // Cargar calendario cuando cambia mes
  useEffect(function () {
    cargarCalendario();
  }, [anio, mes, servicioSeleccionado]);

  // Calendario del servicio seleccionado (ruta admin: incluye los ids
  // de los bloqueos, necesarios para poder desbloquear)
  var cargarCalendario = async function () {
    if (!servicioSeleccionado) return;
    setLoading(true);
    try {
      var mesStr = anio + '-' + String(mes).padStart(2, '0');
      var res = await adminService.getDisponibilidadServicio(servicioSeleccionado, mesStr);
      var data = res.data.data || {};
      setCalendario(data.dias || {});
      setBloqueos(data.servicio ? [data.servicio] : []);
    } catch (err) {
      frontendLogger.error('Error cargando calendario admin', { error: err.message });
      setCalendario({});
    } finally {
      setLoading(false);
    }
  };

  var navMes = function (dir) {
    var newMes = mes + dir;
    var newAnio = anio;
    if (newMes < 1) { newMes = 12; newAnio--; }
    if (newMes > 12) { newMes = 1; newAnio++; }
    setMes(newMes);
    setAnio(newAnio);
    setDiaSeleccionado(null);
  };

  var bloquearFecha = async function () {
    if (!diaSeleccionado || !servicioSeleccionado) return;
    setActionLoading(true);
    try {
      await adminService.bloquearFecha({
        servicioId: servicioSeleccionado,
        fecha: diaSeleccionado,
        motivoBloqueo: motivo.trim() || 'Bloqueado por admin'
      });
      showToast('Fecha bloqueada', 'success');
      frontendLogger.info('Fecha bloqueada', { fecha: diaSeleccionado, servicioId: servicioSeleccionado });
      setMotivo('');
      setDiaSeleccionado(null);
      cargarCalendario();
    } catch (err) {
      var msg = err.response?.data?.error || 'Error al bloquear fecha';
      showToast(msg, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  var desbloquearFecha = async function (dispoId) {
    if (!window.confirm('¿Desbloquear esta fecha?')) return;
    setActionLoading(true);
    try {
      await adminService.desbloquearFecha(dispoId);
      showToast('Fecha desbloqueada', 'success');
      frontendLogger.info('Fecha desbloqueada', { dispoId: dispoId });
      setDiaSeleccionado(null);
      cargarCalendario();
    } catch (err) {
      var msg = err.response?.data?.error || 'Error al desbloquear';
      showToast(msg, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Generar días del calendario
  var primerDia = new Date(anio, mes - 1, 1);
  var ultimoDia = new Date(anio, mes, 0);
  var diasEnMes = ultimoDia.getDate();
  var diaInicioSemana = primerDia.getDay();

  var celdas = [];
  for (var i = 0; i < diaInicioSemana; i++) {
    celdas.push(null);
  }
  for (var d = 1; d <= diasEnMes; d++) {
    celdas.push(d);
  }

  var getInfoDia = function (dia) {
    if (!dia) return { estado: 'vacio', color: '' };
    var fechaStr = anio + '-' + String(mes).padStart(2, '0') + '-' + String(dia).padStart(2, '0');

    var fechaDia = new Date(anio, mes - 1, dia);
    var hoyDate = new Date();
    hoyDate.setHours(0, 0, 0, 0);
    if (fechaDia < hoyDate) return { estado: 'pasado', color: '' };

    var info = calendario[fechaStr];
    if (!info) return { estado: 'disponible', color: 'verde' };

    if (info.bloqueo) {
      return { estado: 'bloqueado', color: 'bloqueado', id: info.bloqueo._id };
    }

    // Ocupado cuando las confirmadas llegan a la capacidad diaria
    var capacidad = (bloqueos[0] && bloqueos[0].capacidadDiaria) || 1;
    if (info.ocupados.length >= capacidad) {
      return { estado: 'ocupado', color: 'rojo' };
    }
    if (info.ocupados.length > 0 || info.pendientes.length > 0) {
      return { estado: 'parcial', color: 'amarillo' };
    }
    return { estado: 'disponible', color: 'verde' };
  };

  var esHoy = function (dia) {
    return dia === hoy.getDate() && mes === hoy.getMonth() + 1 && anio === hoy.getFullYear();
  };

  return (
    <div className="dispo-admin-page">
      <div className="dispo-admin-header">
        <h1 className="dispo-admin-title">Disponibilidad</h1>
        <p className="dispo-admin-subtitle">Bloquea o desbloquea fechas por servicio</p>
      </div>

      {/* Selector de servicio */}
      {loadingServicios ? (
        <div className="dispo-admin-loading-small">
          <div className="spinner"></div>
        </div>
      ) : (
        <div className="dispo-admin-selector">
          <label className="dispo-admin-label">Servicio:</label>
          <select
            className="dispo-admin-select"
            value={servicioSeleccionado}
            onChange={function (e) { setServicioSeleccionado(e.target.value); setDiaSeleccionado(null); }}
          >
            {servicios.map(function (s) {
              return <option key={s._id} value={s._id}>{s.nombre}</option>;
            })}
          </select>
        </div>
      )}

      {/* Navegación mes */}
      <div className="dispo-admin-nav-mes">
        <button className="dispo-admin-nav-btn" onClick={function () { navMes(-1); }}>
          <ChevronLeft size={20} />
        </button>
        <span className="dispo-admin-mes-label">
          {MESES[mes - 1]} {anio}
        </span>
        <button className="dispo-admin-nav-btn" onClick={function () { navMes(1); }}>
          <ChevronRight size={20} />
        </button>
      </div>

      {/* Leyenda */}
      <div className="dispo-admin-leyenda">
        <span className="dispo-admin-ley-item"><span className="dispo-dot dispo-dot-disponible"></span> Disponible</span>
        <span className="dispo-admin-ley-item"><span className="dispo-dot dispo-dot-ocupado"></span> Ocupado</span>
        <span className="dispo-admin-ley-item"><span className="dispo-dot dispo-dot-bloqueado"></span> Bloqueado</span>
      </div>

      {/* Calendario */}
      {loading ? (
        <div className="dispo-admin-loading">
          <div className="spinner"></div>
          <p>Cargando...</p>
        </div>
      ) : (
        <div className="dispo-admin-calendar">
          <div className="dispo-admin-weekdays">
            {DIAS_SEMANA.map(function (d) {
              return <div key={d} className="dispo-admin-weekday">{d}</div>;
            })}
          </div>
          <div className="dispo-admin-grid">
            {celdas.map(function (dia, idx) {
              if (dia === null) return <div key={'e-' + idx} className="dispo-admin-cell dispo-admin-empty"></div>;

              var info = getInfoDia(dia);
              var fechaStr = anio + '-' + String(mes).padStart(2, '0') + '-' + String(dia).padStart(2, '0');
              var isSelected = diaSeleccionado === fechaStr;

              var cellClass = 'dispo-admin-cell';
              if (info.estado === 'pasado') cellClass += ' dispo-admin-pasado';
              else if (info.estado === 'bloqueado') cellClass += ' dispo-admin-bloqueado';
              else if (info.estado === 'ocupado') cellClass += ' dispo-admin-ocupado';
              else if (info.estado === 'parcial') cellClass += ' dispo-admin-pendiente';
              else cellClass += ' dispo-admin-disponible';

              if (esHoy(dia)) cellClass += ' dispo-admin-hoy';
              if (isSelected) cellClass += ' dispo-admin-selected';

              return (
                <button
                  key={dia}
                  className={cellClass}
                  onClick={function () {
                    if (info.estado !== 'pasado') {
                      setDiaSeleccionado(isSelected ? null : fechaStr);
                    }
                  }}
                  disabled={info.estado === 'pasado'}
                >
                  {dia}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Panel de acción para día seleccionado */}
      {diaSeleccionado && (function () {
        var dia = parseInt(diaSeleccionado.split('-')[2]);
        var info = getInfoDia(dia);

        return (
          <div className="dispo-admin-action-panel">
            <h3 className="dispo-admin-action-title">
              <Calendar size={18} />
              {new Date(diaSeleccionado + 'T12:00:00').toLocaleDateString('es-MX', {
                weekday: 'long', day: 'numeric', month: 'long'
              })}
            </h3>

            {info.estado === 'bloqueado' && info.id ? (
              <div className="dispo-admin-action-content">
                <p className="dispo-admin-estado-text">
                  🔒 Esta fecha está <strong>bloqueada</strong>
                </p>
                <button
                  className="dispo-admin-action-btn dispo-admin-btn-unblock"
                  onClick={function () { desbloquearFecha(info.id); }}
                  disabled={actionLoading}
                >
                  <Unlock size={18} />
                  {actionLoading ? 'Desbloqueando...' : 'Desbloquear fecha'}
                </button>
              </div>
            ) : info.estado === 'ocupado' ? (
              <div className="dispo-admin-action-content">
                <p className="dispo-admin-estado-text">
                  🔴 Esta fecha está <strong>ocupada</strong> por una cita confirmada
                </p>
              </div>
            ) : (
              <div className="dispo-admin-action-content">
                <p className="dispo-admin-estado-text">
                  {'🟢 Fecha ' + (info.estado === 'parcial' ? 'parcialmente disponible' : 'disponible')}
                </p>
                <div className="dispo-admin-motivo-field">
                  <label className="dispo-admin-label">Motivo (opcional):</label>
                  <input
                    type="text"
                    className="dispo-admin-motivo-input"
                    placeholder="Ej: Mantenimiento, vacaciones..."
                    value={motivo}
                    onChange={function (e) { setMotivo(e.target.value); }}
                  />
                </div>
                <button
                  className="dispo-admin-action-btn dispo-admin-btn-block"
                  onClick={bloquearFecha}
                  disabled={actionLoading}
                >
                  <Lock size={18} />
                  {actionLoading ? 'Bloqueando...' : 'Bloquear fecha'}
                </button>
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}
