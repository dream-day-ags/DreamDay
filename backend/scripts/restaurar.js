/* ============================================
   DREAM DAY — Restaurar un respaldo

   Reemplaza el contenido de cada colección por el del respaldo.
   ⚠ BORRA lo que haya hoy en esas colecciones, por eso exige
   la palabra --confirmar.

   Uso (desde la carpeta backend):
     node scripts/restaurar.js respaldos/2026-10-29T18-30-00            (solo muestra qué haría)
     node scripts/restaurar.js respaldos/2026-10-29T18-30-00 --confirmar (restaura de verdad)
   ============================================ */

require('dotenv').config();
var fs = require('fs');
var path = require('path');
var mongoose = require('mongoose');

var EJSON = mongoose.mongo.BSON.EJSON;

async function main() {
  var carpeta = process.argv[2];
  var confirmar = process.argv.indexOf('--confirmar') !== -1;
  if (!carpeta || !fs.existsSync(carpeta)) {
    console.error('Indica la carpeta del respaldo. Ejemplo: node scripts/restaurar.js respaldos/2026-10-29T18-30-00');
    process.exit(1);
  }
  if (!process.env.MONGODB_URI) {
    console.error('Falta MONGODB_URI en el archivo .env');
    process.exit(1);
  }

  var archivos = fs.readdirSync(carpeta).filter(function (f) { return f.slice(-5) === '.json'; });
  await mongoose.connect(process.env.MONGODB_URI);
  var db = mongoose.connection.db;

  for (var i = 0; i < archivos.length; i++) {
    var nombre = archivos[i].slice(0, -5);
    var docs = EJSON.parse(fs.readFileSync(path.join(carpeta, archivos[i]), 'utf8'));
    var hoy = await db.collection(nombre).countDocuments();
    console.log(nombre + ': hoy ' + hoy + ' documentos → respaldo ' + docs.length);
    if (confirmar) {
      await db.collection(nombre).deleteMany({});
      if (docs.length) await db.collection(nombre).insertMany(docs);
    }
  }

  console.log(confirmar
    ? '\nRestauración terminada.'
    : '\nNo se cambió nada. Para restaurar de verdad agrega --confirmar');
  await mongoose.disconnect();
}

main().catch(function (err) {
  console.error('Error al restaurar:', err.message);
  process.exit(1);
});
