/* ============================================
   DREAM DAY — Aviso de privacidad para administradores
   Después del login se pregunta al servidor si el usuario ya
   aceptó la versión actual. Si no, debe aceptarla para seguir.
   La aceptación (versión, fecha, IP) queda guardada en el servidor.
   ============================================ */

import { useEffect, useState } from 'react';
import Modal from '../ui/Modal';
import api from '../../services/api';
import negocio from '../../config/negocio';

function AvisoAdminModal() {
  var [pendiente, setPendiente] = useState(false);
  var [guardando, setGuardando] = useState(false);
  var [error, setError] = useState('');

  useEffect(function () {
    api.get('/auth/aviso')
      .then(function (res) { setPendiente(res.data.data.pendiente); })
      // Si falla la consulta no se bloquea el panel; se pregunta en el próximo inicio
      .catch(function () {});
  }, []);

  async function aceptar() {
    setGuardando(true);
    setError('');
    try {
      await api.post('/auth/aviso/aceptar');
      setPendiente(false);
    } catch {
      setError('No se pudo guardar. Revisa tu conexión e intenta de nuevo.');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Modal abierto={pendiente} onCerrar={aceptar} titulo="Aviso de privacidad" tipo="info" cerrable={false}>
      <p>
        En <strong>{negocio.nombreComercial}</strong> usamos tus datos (nombre, correo, teléfono y
        los datos de tus sesiones) solo para darte acceso al panel y proteger tu cuenta.
      </p>
      <p>
        Los datos de los clientes que ves aquí son confidenciales: úsalos solo para atender
        sus cotizaciones y eventos.
      </p>
      {error && <p style={{ color: 'var(--error)' }}>{error}</p>}
      <div className="modal-botones">
        {/* Nueva pestaña para no salir del panel */}
        <a href="/aviso-de-privacidad" target="_blank" rel="noopener noreferrer"
          className="modal-btn modal-btn-secundario">
          Leer aviso completo
        </a>
        <button className="modal-btn modal-btn-primario" onClick={aceptar} disabled={guardando}>
          {guardando ? 'Guardando...' : 'Aceptar'}
        </button>
      </div>
    </Modal>
  );
}

export default AvisoAdminModal;
