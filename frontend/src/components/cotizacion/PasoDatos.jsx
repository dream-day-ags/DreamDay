/* ============================================
   DREAM DAY — Paso 3: Datos del Cliente
   
   Formulario con:
   - Nombre, Email, Telefono
   - Ubicacion del evento, Codigo Postal
   - Notas adicionales (opcional)
   - Aceptar el aviso de privacidad (obligatorio)
   
   ★ Demuestra: validacion en tiempo real
   ============================================ */

import { useState } from 'react';

function PasoDatos({ nombre, email, telefono, ubicacion, codigoPostal, notas, aceptaPrivacidad, onUpdate }) {
  const [ubicando, setUbicando] = useState(false);

  // Usa el GPS del dispositivo (elemento físico) para llenar la dirección del evento.
  function usarMiUbicacion() {
    if (!navigator.geolocation) {
      alert('Tu dispositivo no permite obtener la ubicación.');
      return;
    }
    setUbicando(true);
    navigator.geolocation.getCurrentPosition(
      async function (pos) {
        var lat = pos.coords.latitude, lng = pos.coords.longitude;
        try {
          var r = await fetch('https://nominatim.openstreetmap.org/reverse?format=json&zoom=18&addressdetails=1&lat=' + lat + '&lon=' + lng, { headers: { Accept: 'application/json' } });
          var d = await r.json();
          onUpdate('ubicacion', d.display_name || ('Ubicación GPS: ' + lat.toFixed(5) + ', ' + lng.toFixed(5)));
        } catch (e) {
          onUpdate('ubicacion', 'Ubicación GPS: ' + lat.toFixed(5) + ', ' + lng.toFixed(5));
        }
        setUbicando(false);
      },
      function () {
        setUbicando(false);
        alert('No se pudo obtener tu ubicación. Revisa los permisos del navegador.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  return (
    <div>
      <h3 style={{
        fontFamily: 'var(--font-heading)',
        fontSize: '1.3rem',
        color: 'var(--texto-oscuro)',
        marginBottom: '1.5rem'
      }}>
        Tus datos de contacto
      </h3>

      <div className="paso-datos-grid">
        {/* Nombre */}
        <div className="form-field">
          <label>Nombre completo *</label>
          <input
            type="text"
            placeholder="Ej: María García López"
            value={nombre}
            onChange={function (e) { onUpdate('nombre', e.target.value); }}
          />
          {nombre.length > 0 && nombre.length < 3 && (
            <span className="field-error">Mínimo 3 caracteres</span>
          )}
        </div>

        {/* Email */}
        <div className="form-field">
          <label>Email *</label>
          <input
            type="email"
            placeholder="tu@email.com"
            value={email}
            onChange={function (e) { onUpdate('email', e.target.value); }}
          />
          {email.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && (
            <span className="field-error">Email inválido</span>
          )}
        </div>

        {/* Telefono */}
        <div className="form-field">
          <label>Teléfono (10 dígitos) *</label>
          <input
            type="tel"
            placeholder="4491234567"
            maxLength="10"
            value={telefono}
            onChange={function (e) {
              // Solo permitir numeros
              var val = e.target.value.replace(/\D/g, '');
              onUpdate('telefono', val);
            }}
          />
          {telefono.length > 0 && telefono.length !== 10 && (
            <span className="field-error">Debe tener 10 dígitos</span>
          )}
        </div>

        {/* Codigo Postal */}
        <div className="form-field">
          <label>Código postal *</label>
          <input
            type="text"
            placeholder="20000"
            maxLength="5"
            value={codigoPostal}
            onChange={function (e) {
              var val = e.target.value.replace(/\D/g, '');
              onUpdate('codigoPostal', val);
            }}
          />
          {codigoPostal.length > 0 && codigoPostal.length !== 5 && (
            <span className="field-error">Debe tener 5 dígitos</span>
          )}
        </div>

        {/* Ubicacion */}
        <div className="form-field full-width">
          <label>Ubicación del evento *</label>
          <input
            type="text"
            placeholder="Ej: Salón Las Palmas, Av. Universidad 300, Ags."
            value={ubicacion}
            onChange={function (e) { onUpdate('ubicacion', e.target.value); }}
          />
          <button
            type="button"
            className="btn-ubicacion"
            onClick={usarMiUbicacion}
            disabled={ubicando}
          >
            {ubicando ? '📍 Obteniendo ubicación…' : '📍 Usar mi ubicación'}
          </button>
          {ubicacion.length > 0 && ubicacion.length < 5 && (
            <span className="field-error">Mínimo 5 caracteres</span>
          )}
        </div>

        {/* Notas */}
        <div className="form-field full-width">
          <label>Notas adicionales (opcional)</label>
          <textarea
            placeholder="¿Algo que debamos saber? Temática, alergias, requisitos especiales..."
            value={notas}
            onChange={function (e) { onUpdate('notas', e.target.value); }}
          ></textarea>
        </div>
      </div>

      <div style={{
        background: 'var(--cafe-muy-claro)',
        padding: '1rem 1.5rem',
        borderRadius: '10px',
        marginTop: '1.5rem',
        fontSize: '0.9rem',
        color: 'var(--texto-medio)'
      }}>
        <strong style={{ color: 'var(--texto-oscuro)' }}>🔒 Privacidad:</strong> Tus datos solo
        se usan para contactarte sobre esta cotización. No compartimos tu información.
        <label className="paso-datos-privacidad">
          <input
            type="checkbox"
            checked={aceptaPrivacidad}
            onChange={function (e) { onUpdate('aceptaPrivacidad', e.target.checked); }}
          />
          <span>
            He leído y acepto el{' '}
            {/* Nueva pestaña para no perder lo que ya llenó */}
            <a href="/aviso-de-privacidad" target="_blank" rel="noopener noreferrer">
              aviso de privacidad
            </a> *
          </span>
        </label>
      </div>
    </div>
  );
}

export default PasoDatos;
