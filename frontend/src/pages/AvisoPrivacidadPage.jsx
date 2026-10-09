/* ============================================
   DREAM DAY — Aviso de Privacidad
   Texto genérico: los datos del negocio vienen de config/negocio.js.
   ⚠ Antes de usarlo en producción, completar los datos [PENDIENTE]
   y pedir que un abogado lo revise.
   ============================================ */

import negocio from '../config/negocio';
import './AvisoPrivacidadPage.css';

// Muestra el dato o un aviso visible de que falta llenarlo
function Dato({ valor, nombre }) {
  if (valor) return <strong>{valor}</strong>;
  return <span className="aviso-pendiente">[PENDIENTE: {nombre}]</span>;
}

function AvisoPrivacidadPage() {
  var email = negocio.emailPrivacidad;

  return (
    <div className="aviso-page">
      <h1 className="aviso-titulo">Aviso de Privacidad</h1>
      <p className="aviso-fecha">Última actualización: {negocio.avisoActualizado}</p>

      <section>
        <h2>1. ¿Quién es responsable de tus datos?</h2>
        <p>
          <Dato valor={negocio.responsable} nombre="nombre o razón social" />, que opera
          con el nombre comercial <strong>{negocio.nombreComercial}</strong>, con domicilio
          en <Dato valor={negocio.domicilio} nombre="domicilio" />, {negocio.ciudad}, es
          responsable del uso y protección de tus datos personales, conforme a la Ley Federal
          de Protección de Datos Personales en Posesión de los Particulares.
        </p>
      </section>

      <section>
        <h2>2. ¿Qué datos recabamos?</h2>
        <p>Cuando solicitas una cotización te pedimos:</p>
        <ul>
          <li>Nombre completo</li>
          <li>Correo electrónico y teléfono</li>
          <li>Ubicación y código postal del evento</li>
          <li>Fecha, hora, número de personas y servicios que te interesan</li>
          <li>Notas que tú decidas escribir sobre el evento</li>
        </ul>
        <p>
          Por seguridad también se registra la dirección IP desde la que se envía la solicitud.
          No te pedimos datos sensibles. Si en las notas mencionas algo como alergias o
          necesidades especiales, solo lo usaremos para preparar tu evento.
        </p>
      </section>

      <section>
        <h2>3. ¿Para qué usamos tus datos?</h2>
        <p>Usamos tus datos únicamente para:</p>
        <ul>
          <li>Preparar y enviarte tu cotización</li>
          <li>Contactarte para aclarar detalles, confirmar o dar seguimiento a tu evento</li>
          <li>Revisar la disponibilidad y organizar los servicios contratados</li>
          <li>Permitirte consultar tu cotización con tu código o tu correo</li>
        </ul>
        <p>
          No usamos tus datos para publicidad ni los vendemos.
        </p>
      </section>

      <section>
        <h2>4. ¿Con quién compartimos tus datos?</h2>
        <p>
          No compartimos tus datos con otras empresas para sus propios fines. Para operar
          el sitio usamos proveedores de tecnología (por ejemplo, alojamiento del sitio,
          base de datos y envío de correos), que solo tratan la información por nuestra
          cuenta y para dar el servicio. También podríamos entregarlos a una autoridad si
          la ley nos lo exige.
        </p>
      </section>

      <section>
        <h2>5. ¿Cuánto tiempo guardamos tus datos?</h2>
        <p>
          Guardamos tus datos mientras sean necesarios para atender tu cotización o evento y
          para cumplir obligaciones legales. Después se archivan o eliminan.
        </p>
      </section>

      <section>
        <h2>6. Tus derechos (ARCO)</h2>
        <p>
          Puedes pedirnos <strong>acceder</strong> a tus datos, <strong>rectificarlos</strong> si
          son incorrectos, <strong>cancelarlos</strong> u <strong>oponerte</strong> a su uso.
          También puedes revocar tu consentimiento. Para hacerlo, escríbenos
          a <a href={'mailto:' + email}>{email}</a> con:
        </p>
        <ul>
          <li>Tu nombre y un medio para responderte</li>
          <li>Una copia de una identificación (o la de tu representante)</li>
          <li>Qué derecho quieres ejercer y sobre qué datos</li>
          <li>Tu código de cotización, si lo tienes</li>
        </ul>
        <p>Te responderemos en los plazos que marca la ley.</p>
      </section>

      <section>
        <h2>7. Cookies y almacenamiento del navegador</h2>
        <p>
          El sitio no usa cookies de publicidad ni de rastreo. Guardamos en tu navegador
          tu carrito de servicios y, si eres administrador, tu sesión. Puedes borrarlos
          desde la configuración de tu navegador.
        </p>
      </section>

      <section>
        <h2>8. Cambios a este aviso</h2>
        <p>
          Si cambiamos este aviso, publicaremos la nueva versión en esta misma página con
          su fecha de actualización.
        </p>
      </section>

      <section>
        <h2>9. Contacto</h2>
        <p>
          Para cualquier duda sobre tus datos: <a href={'mailto:' + email}>{email}</a>
          {negocio.telefono && <> · Tel. {negocio.telefono}</>}
        </p>
      </section>
    </div>
  );
}

export default AvisoPrivacidadPage;
