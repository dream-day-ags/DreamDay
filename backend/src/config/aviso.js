/* ============================================
   DREAM DAY — Versión del aviso de privacidad
   El servidor es la fuente de verdad: se guarda en cada cotización
   y en cada usuario que lo acepta. Al cambiar el texto del aviso,
   cambiar esta versión (o AVISO_VERSION en el .env / Render) y
   todos los administradores tendrán que aceptarlo otra vez.
   ============================================ */

module.exports = {
  VERSION_AVISO: process.env.AVISO_VERSION || '2026-10-09'
};
