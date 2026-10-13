/* ============================================
   DREAM DAY — Modal del aviso de privacidad
   Se muestra la primera vez que alguien entra al sitio.
   Al aceptar se guarda la fecha del aviso en el navegador;
   si el aviso cambia (negocio.avisoActualizado), se muestra otra vez.
   ============================================ */

import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Modal from '../ui/Modal';
import negocio from '../../config/negocio';

var CLAVE = 'dreamday_aviso_aceptado';

// localStorage puede fallar (modo privado, almacenamiento bloqueado)
function yaAcepto() {
  try { return localStorage.getItem(CLAVE) === negocio.avisoActualizado; }
  catch { return false; }
}

function AvisoPrivacidadModal() {
  var location = useLocation();
  var [aceptado, setAceptado] = useState(yaAcepto);

  function aceptar() {
    try { localStorage.setItem(CLAVE, negocio.avisoActualizado); }
    catch { /* sin almacenamiento: solo se cierra en esta visita */ }
    setAceptado(true);
  }

  // En la página del aviso no se tapa el texto que la persona quiere leer.
  // En /admin no se muestra: los administradores aceptan el aviso en el
  // servidor (AvisoAdminModal), así queda prueba de su consentimiento.
  var omitir = location.pathname === '/aviso-de-privacidad' || location.pathname.startsWith('/admin');

  return (
    <Modal
      abierto={!aceptado && !omitir}
      onCerrar={aceptar}
      titulo="Aviso de privacidad"
      tipo="info"
      cerrable={false}
    >
      <p>
        En <strong>{negocio.nombreComercial}</strong> usamos tus datos solo para preparar tu
        cotización y contactarte sobre tu evento. No los vendemos ni los usamos para publicidad.
      </p>
      <p>
        Este sitio guarda tu carrito en tu navegador y no usa cookies de rastreo.
      </p>
      <div className="modal-botones">
        <Link to="/aviso-de-privacidad" className="modal-btn modal-btn-secundario">
          Leer aviso completo
        </Link>
        <button className="modal-btn modal-btn-primario" onClick={aceptar}>
          Aceptar
        </button>
      </div>
    </Modal>
  );
}

export default AvisoPrivacidadModal;
