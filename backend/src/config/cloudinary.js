var cloudinary = require('cloudinary').v2;
var logger = require('./logger');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// Verificar conexion (no fatal si falla)
if (process.env.CLOUDINARY_CLOUD_NAME) {
  cloudinary.api.ping()
    .then(function () {
      logger.info('Cloudinary conectado exitosamente', {
        context: { cloudName: process.env.CLOUDINARY_CLOUD_NAME }
      });
    })
    .catch(function (err) {
      logger.warn('Cloudinary no disponible', {
        error: { message: err.message }
      });
    });
} else {
  logger.warn('Cloudinary no configurado (sin CLOUDINARY_CLOUD_NAME)');
}

module.exports = cloudinary;