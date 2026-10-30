/* ============================================
   DREAM DAY — Respaldo de la base de datos

   Guarda TODAS las colecciones en archivos JSON dentro de
   backend/respaldos/<fecha-hora>/ (esa carpeta NO se sube a GitHub:
   contiene datos personales y contraseñas cifradas).

   Uso (desde la carpeta backend):
     node scripts/respaldo.js

   Usa la variable MONGODB_URI del archivo .env. Solo LEE la base:
   no modifica ni borra nada.
   ============================================ */

require('dotenv').config();
var fs = require('fs');
var path = require('path');
var mongoose = require('mongoose');

var EJSON = mongoose.mongo.BSON.EJSON; // conserva ObjectId y fechas

async function main() {
  if (!process.env.MONGODB_URI) {
    console.error('Falta MONGODB_URI en el archivo .env');
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGODB_URI);
  var db = mongoose.connection.db;

  var sello = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  var carpeta = path.join(__dirname, '..', 'respaldos', sello);
  fs.mkdirSync(carpeta, { recursive: true });

  var colecciones = await db.listCollections({}, { nameOnly: true }).toArray();
  var total = 0;
  for (var i = 0; i < colecciones.length; i++) {
    var nombre = colecciones[i].name;
    if (nombre.indexOf('system.') === 0) continue;
    var docs = await db.collection(nombre).find({}).toArray();
    fs.writeFileSync(path.join(carpeta, nombre + '.json'), EJSON.stringify(docs, null, 2, { relaxed: false }));
    console.log('  ' + nombre + ': ' + docs.length + ' documentos');
    total += docs.length;
  }

  console.log('\nRespaldo listo: ' + total + ' documentos en');
  console.log('  ' + carpeta);
  await mongoose.disconnect();
}

main().catch(function (err) {
  console.error('Error en el respaldo:', err.message);
  process.exit(1);
});
