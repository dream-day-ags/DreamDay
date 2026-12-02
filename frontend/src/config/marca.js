/* ============================================
   Marca del frontend (white-label)

   Lee el negocio desde variables de entorno de Vite
   (VITE_*), con Dream Day como valor por defecto. Cada
   cliente pone sus valores en su despliegue de Vercel,
   sin tocar el código.

   Los colores se aplican en main.jsx a las variables CSS
   de styles/variables.css.
   ============================================ */

var env = import.meta.env;

var colores = {
  '--cafe-claro': env.VITE_COLOR_PRINCIPAL || '#C9A68D',
  '--cafe-pastel': env.VITE_COLOR_PASTEL || '#D4B8A5',
  '--cafe-suave': env.VITE_COLOR_SUAVE || '#E8D5C4',
  '--cafe-muy-claro': env.VITE_COLOR_MUY_CLARO || '#F5EDE6',
  '--crema': env.VITE_COLOR_FONDO || '#FDF9F5',
};

var marca = {
  nombre: env.VITE_BRAND_NAME || 'Dream Day',
  eslogan: env.VITE_BRAND_ESLOGAN || 'Todo Para Tu Evento',
  // Frase secundaria del inicio (bajo el nombre)
  tagline: env.VITE_BRAND_TAGLINE || 'Hacemos realidad tus sueños',
  // Inicial para las letras decorativas del inicio
  inicial: (env.VITE_BRAND_NAME || 'Dream Day').charAt(0).toUpperCase(),
  ciudad: env.VITE_BRAND_CIUDAD || 'Aguascalientes, México',
  // Logo que se muestra dentro de la app (archivo en /public del cliente)
  logo: env.VITE_BRAND_LOGO || '/logo.png',
  // Descripción para el <title> y buscadores
  descripcion: env.VITE_BRAND_DESCRIPCION
    || 'Servicios para eventos. Comida, bebidas, postres, inflables y más.',
  contacto: {
    // Solo dígitos, para los enlaces de wa.me
    whatsapp: (env.VITE_WHATSAPP || '524492870267').replace(/\D/g, ''),
    email: env.VITE_BRAND_EMAIL || 'contacto@dreamday.mx',
    telefono: env.VITE_BRAND_TELEFONO || '449 123 4567',
  },
  colores: colores,
};

export default marca;
