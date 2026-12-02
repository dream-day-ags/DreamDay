/* ============================================
   DREAM DAY — Pantalla de Exito
   
   Se muestra despues de enviar la cotizacion.
   Muestra:
   - Codigo de referencia (DD2603-XXXX)
   - Boton de WhatsApp para seguimiento
   - Boton para volver al inicio
   - Boton para activar notificaciones (PWA)
   ============================================ */

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  soportaNotificaciones, permisoActual, pedirPermiso, notificar, recordarCotizacion
} from '../../utils/notificaciones';

function PantallaExito({ respuesta, onNueva }) {
  var codigo = respuesta.codigoReferencia;
  var [permiso, setPermiso] = useState(permisoActual());

  function avisoEnviada() {
    notificar('¡Cotización enviada!', 'Tu código es ' + codigo + '. Te avisaremos cuando cambie su estado.', '/mi-cotizacion');
  }

  useEffect(function () {
    // Se guarda en el dispositivo para avisar de cambios de estado
    recordarCotizacion(codigo, 'pendiente');
    if (permisoActual() === 'granted') avisoEnviada();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codigo]);

  async function activarNotificaciones() {
    var r = await pedirPermiso();
    setPermiso(r);
    if (r === 'granted') avisoEnviada();
  }

  return (
    <div className="wizard-content">
      <div className="exito">
        <div className="exito-icon">🎉</div>
        <h2>¡Solicitud Enviada!</h2>
        <p className="exito-mensaje">
          Tu solicitud de cotización ha sido recibida. Te contactaremos
          pronto para finalizar los detalles.
        </p>

        {/* Codigo de referencia */}
        <div className="exito-codigo">
          <label>Tu código de referencia:</label>
          <span>{respuesta.codigoReferencia}</span>
        </div>

        <p style={{
          fontSize: '0.9rem',
          color: 'var(--texto-medio)',
          maxWidth: '450px',
          margin: '0 auto 1rem'
        }}>
          Guarda este código para dar seguimiento a tu cotización.
          También puedes contactarnos directamente por WhatsApp.
        </p>

        {/* Notificaciones (PWA) */}
        {soportaNotificaciones() && permiso === 'default' && (
          <button type="button" className="btn-notificaciones" onClick={activarNotificaciones}>
            🔔 Avisarme cuando cambie el estado
          </button>
        )}
        {permiso === 'granted' && (
          <p className="exito-notif-ok">🔔 Notificaciones activadas: te avisaremos cuando cambie el estado.</p>
        )}

        {/* Acciones */}
        <div className="exito-actions">
          {/* Boton WhatsApp */}
          <a
            href={respuesta.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-whatsapp"
          >
            💬 Contactar por WhatsApp
          </a>

          {/* Boton volver */}
          <Link
            to="/"
            className="btn-secondary"
            style={{
              display: 'inline-block',
              padding: '0.8rem 2rem',
              textDecoration: 'none',
              textAlign: 'center'
            }}
          >
            Volver al Inicio
          </Link>
        </div>
      </div>
    </div>
  );
}

export default PantallaExito;
