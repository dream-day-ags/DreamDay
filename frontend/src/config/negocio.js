/* ============================================
   Datos del negocio para el AVISO DE PRIVACIDAD

   El nombre, la ciudad, el correo y el teléfono se toman
   de la marca (config/marca.js). Los datos legales propios
   (razón social, domicilio y fecha del aviso) se ponen por
   variables de entorno de Vite por cada cliente.

   ⚠ Los campos vacíos se muestran como [PENDIENTE] en el aviso.
   Completarlos con datos reales y pedir que un abogado revise el texto.
   ============================================ */

import marca from './marca';

var env = import.meta.env;

var negocio = {
  nombreComercial: marca.nombre,
  // Persona física o empresa responsable de los datos (razón social)
  responsable: env.VITE_LEGAL_RESPONSABLE || '',
  domicilio: env.VITE_LEGAL_DOMICILIO || '',
  ciudad: marca.ciudad,
  emailPrivacidad: marca.contacto.email,
  telefono: marca.contacto.telefono,
  // Fecha de la última actualización del aviso
  avisoActualizado: env.VITE_AVISO_ACTUALIZADO || '9 de octubre de 2026'
};

export default negocio;
