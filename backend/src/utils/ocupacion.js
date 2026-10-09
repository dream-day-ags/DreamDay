/* ============================================
   DREAM DAY — Ocupación de servicios por día

   Un servicio puede tener capacidadDiaria > 1 (ej. 2
   castillos inflables). Cada cotización confirmada crea
   UN registro "ocupado" por servicio y día; un bloqueo
   del admin crea un registro "bloqueado_admin".

   Un servicio está LLENO un día si está bloqueado o si
   sus confirmadas llegan a su capacidad.
   ============================================ */

/**
 * Agrupa registros de Disponibilidad por fecha y servicio.
 * registros: [{ fecha, servicioId, estado }]
 * Devuelve: { 'YYYY-MM-DD': { '<servicioId>': { ocupados: n, bloqueado: bool } } }
 */
function agruparPorDia(registros) {
  var dias = {};
  (registros || []).forEach(function (r) {
    if (!r || r.estado === 'disponible') return;
    var sid = String(r.servicioId);
    if (!dias[r.fecha]) dias[r.fecha] = {};
    if (!dias[r.fecha][sid]) dias[r.fecha][sid] = { ocupados: 0, bloqueado: false };
    if (r.estado === 'bloqueado_admin') dias[r.fecha][sid].bloqueado = true;
    if (r.estado === 'ocupado') dias[r.fecha][sid].ocupados++;
  });
  return dias;
}

/**
 * Para un día: cuántos servicios están llenos y cuántos tienen
 * alguna ocupación (llenos o parciales).
 * porServicio: { '<servicioId>': { ocupados, bloqueado } }
 * capacidades: { '<servicioId>': capacidadDiaria }
 */
function resumenDia(porServicio, capacidades) {
  var llenos = [];
  var afectados = [];
  Object.keys(porServicio || {}).forEach(function (sid) {
    var s = porServicio[sid];
    var capacidad = (capacidades && capacidades[sid]) || 1;
    afectados.push(sid);
    if (s.bloqueado || s.ocupados >= capacidad) llenos.push(sid);
  });
  return { llenos: llenos, afectados: afectados };
}

module.exports = { agruparPorDia, resumenDia };
