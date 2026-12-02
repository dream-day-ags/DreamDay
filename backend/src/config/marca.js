/* ============================================
   Marca / negocio actual del backend (white-label)

   Todo lo que identifica al negocio sale de variables
   de entorno, para que el MISMO código sirva a varios
   clientes, cada uno con su propio despliegue y su .env.
   Dream Day es solo el valor por defecto.
   ============================================ */

var brandName = process.env.BRAND_NAME || 'Dream Day';
var brandId = (process.env.BRAND_ID || 'dreamday')
  .toLowerCase()
  .replace(/[^a-z0-9-]/g, '');

// Prefijo de 2 letras para los códigos de cotización (ej. DD2603-A7K9).
// Por defecto usa las iniciales del nombre (Dream Day -> DD).
var iniciales = brandName.split(/\s+/).filter(Boolean).slice(0, 2)
  .map(function (w) { return w.charAt(0); }).join('').toUpperCase();
var codigoPrefijo = (process.env.BRAND_CODIGO_PREFIJO || iniciales || 'DD')
  .toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3) || 'DD';

module.exports = {
  // Nombre visible del negocio (correos, calendario, etc.)
  nombre: brandName,
  // Identificador corto, sin espacios (carpetas, logs)
  id: brandId,
  // Frase corta bajo el nombre en los correos
  eslogan: process.env.BRAND_ESLOGAN || 'Todo para tu evento',
  // Color principal de los correos (el resto del color vive en el frontend)
  color: process.env.BRAND_COLOR || '#C9A68D',
  // Prefijo de los códigos de cotización
  codigoPrefijo: codigoPrefijo,
  // Carpeta base en Cloudinary: aísla las imágenes de cada cliente
  // aunque compartan la misma cuenta de Cloudinary.
  cloudinaryCarpeta: process.env.CLOUDINARY_CARPETA || brandId,
  // Datos de contacto que aparecen en correos y PDFs
  contacto: {
    whatsapp: process.env.WHATSAPP_NUMERO || '+524491234567',
    email: process.env.BREVO_SENDER_EMAIL || 'contacto@dreamday.mx',
    ciudad: process.env.BRAND_CIUDAD || 'Aguascalientes, México',
  },
};
