import { DIAS_AVISO } from "./theme.js";

// Fechas como texto "AAAA-MM-DD" (hora local), para no correr el día por zona horaria.
export const hoy = () => toISO(new Date());
export function toISO(d) {
  const z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
export function parseISO(s) {
  if (!s) return null;
  const [y, m, d] = String(s).slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(s, n) {
  const d = parseISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
}
export function addMonths(s, n) {
  const d = parseISO(s);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return toISO(d);
}
export const diffDays = (a, b) => Math.round((parseISO(a) - parseISO(b)) / 86400000);
export const fmtFecha = (s) => (s ? parseISO(s).toLocaleDateString("es-GT", { day: "2-digit", month: "short", year: "numeric" }) : "—");

export const cerrado = (s) => s.estado === "Realizado" || s.estado === "Cancelado";

// Mantenimientos preventivos repartidos en el tiempo de garantía.
// Ej.: 12 meses y 4 mantenimientos -> meses 3, 6, 9 y 12.
export function generarPreventivos(equipo) {
  const n = Number(equipo.mantenimientos_ofrecidos) || 0;
  const meses = Number(equipo.garantia_meses) || 0;
  if (!n || !meses || !equipo.fecha_entrega) return [];
  return Array.from({ length: n }, (_, i) => ({
    equipo_id: equipo.id,
    tipo: "Mantenimiento preventivo",
    numero: i + 1,
    fecha_programada: addMonths(equipo.fecha_entrega, Math.round(((i + 1) * meses) / n)),
    fecha_realizada: null,
    tecnico_id: null,
    estado: "Pendiente",
    hoja_servicio: null,
    hoja_nombre: null,
    notas: "",
    demo: !!equipo.demo,
  }));
}

export const garantiaVence = (e) =>
  e.fecha_entrega && Number(e.garantia_meses) ? addMonths(e.fecha_entrega, Number(e.garantia_meses)) : null;

export function estadoVisible(s, ref = hoy()) {
  if (cerrado(s)) return s.estado;
  if (!s.fecha_programada) return "Sin fecha";
  const d = diffDays(s.fecha_programada, ref);
  if (d < 0) return "Vencido";
  if (d <= DIAS_AVISO) return "Próximo";
  return s.estado;
}

// Avisos de la plataforma: servicios abiertos a 15 días o menos (o ya vencidos)
// y garantías que vencen en los próximos 30 días.
export function calcularAvisos(equipos, servicios, ref = hoy()) {
  const byId = new Map(equipos.map((e) => [e.id, e]));
  const avisos = [];
  servicios.forEach((s) => {
    if (cerrado(s) || !s.fecha_programada) return;
    const d = diffDays(s.fecha_programada, ref);
    if (d <= DIAS_AVISO) {
      avisos.push({ clase: d < 0 ? "vencido" : "proximo", dias: d, servicio: s, equipo: byId.get(s.equipo_id) });
    }
  });
  equipos.forEach((e) => {
    const v = garantiaVence(e);
    if (!v) return;
    const d = diffDays(v, ref);
    if (d >= 0 && d <= 30) avisos.push({ clase: "garantia", dias: d, equipo: e, fecha: v });
  });
  return avisos.sort((a, b) => a.dias - b.dias);
}

export function ausenteEn(tecnicoId, fecha, ausencias) {
  return ausencias.find((a) => a.tecnico_id === tecnicoId && a.desde <= fecha && fecha <= (a.hasta || a.desde));
}

// Disponibilidad de cada técnico en una fecha: Ausente, Ocupado (con sus servicios) o Libre.
export function disponibilidad(tecnicos, servicios, ausencias, fecha = hoy()) {
  return tecnicos
    .filter((t) => t.activo !== false)
    .map((t) => {
      const aus = ausenteEn(t.id, fecha, ausencias);
      const delDia = servicios.filter(
        (s) => s.tecnico_id === t.id && s.estado !== "Cancelado" && (s.fecha_realizada || s.fecha_programada) === fecha
      );
      const estado = aus ? "Ausente" : delDia.length ? "Ocupado" : "Libre";
      return { tecnico: t, estado, servicios: delDia, ausencia: aus };
    })
    .sort((a, b) => ["Libre", "Ocupado", "Ausente"].indexOf(a.estado) - ["Libre", "Ocupado", "Ausente"].indexOf(b.estado) || a.tecnico.nombre.localeCompare(b.tecnico.nombre));
}

// Pendientes agrupados por hospital/cliente.
export function pendientesPorHospital(equipos, servicios, ref = hoy()) {
  const byId = new Map(equipos.map((e) => [e.id, e]));
  const grupos = new Map();
  servicios.forEach((s) => {
    if (cerrado(s)) return;
    const e = byId.get(s.equipo_id);
    const cliente = e?.cliente || "Sin cliente";
    if (!grupos.has(cliente)) grupos.set(cliente, { cliente, vencidos: 0, proximos: 0, sinTecnico: 0, total: 0, items: [] });
    const g = grupos.get(cliente);
    const est = estadoVisible(s, ref);
    g.total++;
    if (est === "Vencido") g.vencidos++;
    if (est === "Próximo") g.proximos++;
    if (!s.tecnico_id) g.sinTecnico++;
    g.items.push({ servicio: s, equipo: e, estado: est });
  });
  return [...grupos.values()]
    .map((g) => ({ ...g, items: g.items.sort((a, b) => (a.servicio.fecha_programada || "9").localeCompare(b.servicio.fecha_programada || "9")) }))
    .sort((a, b) => b.vencidos - a.vencidos || b.proximos - a.proximos || b.total - a.total);
}
