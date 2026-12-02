/* ============================================
   DREAM DAY — Middleware: Upload con Sharp + Cloudinary
   
   Flujo:
   1. Multer recibe la imagen en memoria (buffer)
   2. Sharp comprime y optimiza (max 1200px, WebP, 80%)
   3. Buffer comprimido se sube a Cloudinary
   
   Resultado: imágenes más livianas, subida más rápida,
   menos uso de ancho de banda en Cloudinary.
   ============================================ */
var multer = require('multer');
var sharp = require('sharp');
var cloudinary = require('../config/cloudinary');
var logger = require('../config/logger');
var MARCA = require('../config/marca');

// Almacenamiento temporal en memoria
var storage = multer.memoryStorage();

// Filtro: solo imagenes
var fileFilter = function (req, file, cb) {
  var tiposPermitidos = ['image/jpeg', 'image/png', 'image/webp'];
  if (tiposPermitidos.indexOf(file.mimetype) !== -1) {
    cb(null, true);
  } else {
    cb(new Error('Solo se permiten imagenes (JPEG, PNG, WEBP)'), false);
  }
};

// Configuracion de Multer
var upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB maximo (antes de comprimir)
    files: 5
  }
});

/**
 * Comprimir imagen con Sharp antes de subir a Cloudinary.
 * - Redimensiona a max 1200px de ancho (mantiene proporción)
 * - Convierte a WebP (mejor compresión que JPEG/PNG)
 * - Calidad 80% (equilibrio entre calidad y peso)
 * - Strip metadata (EXIF, GPS, etc.) para privacidad y peso
 * 
 * @param {Buffer} buffer - Buffer original de la imagen
 * @returns {Buffer} - Buffer comprimido
 */
async function comprimirImagen(buffer) {
  try {
    var imagen = sharp(buffer);
    var metadata = await imagen.metadata();

    var tamanoOriginal = buffer.length;

    var comprimida = await imagen
      .resize({
        width: 1200,
        height: 1200,
        fit: 'inside',            // No distorsionar, ajustar dentro del límite
        withoutEnlargement: true  // No agrandar imágenes pequeñas
      })
      .webp({
        quality: 80,
        effort: 4                 // Balance entre velocidad y compresión
      })
      .rotate()                   // Auto-rotar según EXIF
      .toBuffer();

    var tamanoFinal = comprimida.length;
    var reduccion = Math.round((1 - tamanoFinal / tamanoOriginal) * 100);

    logger.info('Imagen comprimida con Sharp', {
      context: {
        original: Math.round(tamanoOriginal / 1024) + 'KB',
        comprimida: Math.round(tamanoFinal / 1024) + 'KB',
        reduccion: reduccion + '%',
        formatoOriginal: metadata.format,
        dimensionesOriginales: metadata.width + 'x' + metadata.height
      }
    });

    return comprimida;
  } catch (err) {
    // Si Sharp falla, devolver el buffer original
    logger.warn('Error comprimiendo imagen, usando original', {
      error: err.message
    });
    return buffer;
  }
}

/**
 * Sube una imagen a Cloudinary con compresión previa.
 * Retorna { url, thumbnailUrl, publicId }
 */
var subirACloudinary = async function (fileBuffer, opciones) {
  var carpeta = opciones.carpeta || (MARCA.cloudinaryCarpeta + '/servicios');
  var nombreBase = opciones.nombre || 'imagen';

  // ★ Comprimir con Sharp antes de subir
  var bufferComprimido = await comprimirImagen(fileBuffer);

  // Limpiar nombre para URL
  var nombreLimpio = nombreBase
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .substring(0, 50);

  return new Promise(function (resolve, reject) {
    var uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: carpeta,
        public_id: nombreLimpio + '-' + Date.now(),
        resource_type: 'image',
        format: 'webp'  // Mantener WebP en Cloudinary
      },
      function (error, result) {
        if (error) {
          logger.error('Error subiendo a Cloudinary', {
            error: { message: error.message }
          });
          reject(error);
        } else {
          // Generar URL de thumbnail usando transformaciones de Cloudinary
          var thumbnailUrl = cloudinary.url(result.public_id, {
            width: 400,
            height: 300,
            crop: 'fill',
            quality: 75,
            format: 'webp'
          });

          resolve({
            url: result.secure_url,
            thumbnailUrl: thumbnailUrl,
            publicId: result.public_id,
            ancho: result.width,
            alto: result.height,
            tamano: result.bytes
          });
        }
      }
    );

    uploadStream.end(bufferComprimido);
  });
};

/**
 * Elimina una imagen de Cloudinary por su publicId
 */
var eliminarDeCloudinary = function (publicId) {
  return new Promise(function (resolve, reject) {
    cloudinary.uploader.destroy(publicId, function (error, result) {
      if (error) {
        logger.error('Error eliminando de Cloudinary', {
          error: { message: error.message },
          context: { publicId: publicId }
        });
        reject(error);
      } else {
        resolve(result);
      }
    });
  });
};

module.exports = {
  upload: upload,
  subirACloudinary: subirACloudinary,
  eliminarDeCloudinary: eliminarDeCloudinary
};
