// Importación del Excel de equipos vendidos.
// Reconoce las columnas por su nombre (sin importar mayúsculas ni tildes) y
// arma equipos + mantenimientos 1.º a 4.º con fecha, técnico y hoja de servicio.
import * as XLSX from "xlsx";
import { uid } from "./db.js";
import { generarPreventivos, toISO, hoy } from "./logic.js";

const norm = (t) =>
  String(t || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const CAMPOS = {
  tipo: ["tipo de equipo", "tipo equipo", "tipo", "equipo", "descripcion"],
  marca: ["marca"],
  modelo: ["modelo"],
  serie: ["numero de serie", "no de serie", "n de serie", "num serie", "serie", "sn"],
  cliente: ["cliente", "hospital", "institucion"],
  direccion: ["direccion", "ubicacion"],
  telefono: ["telefono de contacto", "telefono contacto", "telefono", "tel", "contacto"],
  garantia: ["tiempo de garantia", "garantia meses", "garantia"],
  ofrecidos: ["cuantos mantenimientos", "mantenimientos ofrecidos", "no de mantenimientos", "numero de mantenimientos", "cantidad de mantenimientos", "mantenimientos"],
  fecha_entrega: ["fecha de venta", "fecha de entrega", "fecha de instalacion", "fecha venta", "fecha entrega", "fecha instalacion", "fecha"],
};

const ORDINALES = [
  [/\b(1|1er|1ro|1o|primer|primero|uno)\b/],
  [/\b(2|2do|2o|segundo|dos)\b/],
  [/\b(3|3er|3ro|3o|tercer|tercero|tres)\b/],
  [/\b(4|4to|4o|cuarto|cuatro)\b/],
];

function mapearColumnas(headers) {
  const usados = new Set();
  const m = {};
  // Primero las columnas de cada mantenimiento (llevan número + palabra clave)
  headers.forEach((h, i) => {
    const n = norm(h);
    ORDINALES.forEach(([re], k) => {
      if (!re.test(n) || !/mant|serv|visita|prev/.test(n) && !/fecha|tecnico|hoja/.test(n)) return;
      const key = /tecnico/.test(n) ? "tecnico" : /hoja|boleta|reporte/.test(n) ? "hoja" : /fecha/.test(n) || /mant|prev/.test(n) ? "fecha" : null;
      if (key && m[`m${k + 1}_${key}`] === undefined) {
        m[`m${k + 1}_${key}`] = i;
        usados.add(i);
      }
    });
  });
  Object.entries(CAMPOS).forEach(([campo, alias]) => {
    for (const a of alias) {
      const i = headers.findIndex((h, j) => !usados.has(j) && norm(h) === a);
      if (i >= 0) { m[campo] = i; usados.add(i); return; }
    }
    for (const a of alias) {
      const i = headers.findIndex((h, j) => !usados.has(j) && norm(h).includes(a));
      if (i >= 0) { m[campo] = i; usados.add(i); return; }
    }
  });
  return m;
}

function aFecha(v) {
  if (v === null || v === undefined || v === "") return null;
  if (v instanceof Date && !isNaN(v)) return toISO(v);
  if (typeof v === "number") {
    const d = XLSX.SSF.parse_date_code(v);
    if (d) return toISO(new Date(d.y, d.m - 1, d.d));
  }
  const t = String(v).trim();
  let r = t.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/); // dd/mm/aaaa
  if (r) {
    const y = r[3].length === 2 ? 2000 + Number(r[3]) : Number(r[3]);
    return toISO(new Date(y, Number(r[2]) - 1, Number(r[1])));
  }
  r = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (r) return toISO(new Date(Number(r[1]), Number(r[2]) - 1, Number(r[3])));
  return null;
}

function aMeses(v) {
  if (v === null || v === undefined || v === "") return 0;
  if (typeof v === "number") return v;
  const t = norm(v);
  const n = parseFloat(t.replace(",", ".")) || (/un ano|1 ano/.test(t) ? 1 : 0);
  if (/ano/.test(t)) return Math.round(n * 12);
  return Math.round(n);
}

export async function leerExcel(file) {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { cellDates: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const filas = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "", raw: true });
  // La fila de encabezados es la primera que tiene al menos 3 textos reconocibles.
  let hi = filas.findIndex((f) => Object.keys(mapearColumnas(f.map(String))).length >= 3);
  if (hi < 0) hi = 0;
  const headers = filas[hi].map(String);
  const mapa = mapearColumnas(headers);
  const datos = filas.slice(hi + 1).filter((f) => f.some((c) => String(c).trim() !== ""));
  return { headers, mapa, datos, hoja: wb.SheetNames[0] };
}

// Convierte las filas en registros, reutilizando equipos existentes con la misma serie.
export function prepararImportacion({ mapa, datos }, existentes) {
  const get = (f, k) => (mapa[k] === undefined ? "" : f[mapa[k]]);
  const tecs = new Map(existentes.tecnicos.map((t) => [norm(t.nombre), t]));
  const nuevosTecnicos = [];
  const porSerie = new Map(existentes.equipos.filter((e) => e.serie).map((e) => [norm(e.serie), e]));
  const equipos = [];
  const servicios = [];
  const avisos = [];
  const ref = hoy();

  const tecnicoPorNombre = (nombre) => {
    const k = norm(nombre);
    if (!k) return null;
    if (!tecs.has(k)) {
      const t = { id: uid(), nombre: String(nombre).trim(), telefono: "", correo: "", especialidad: "", activo: true, demo: false };
      tecs.set(k, t);
      nuevosTecnicos.push(t);
    }
    return tecs.get(k).id;
  };

  datos.forEach((f, idx) => {
    const serie = String(get(f, "serie")).trim();
    const previo = serie ? porSerie.get(norm(serie)) : null;
    const e = {
      ...(previo || {}),
      id: previo?.id || uid(),
      tipo: String(get(f, "tipo")).trim() || previo?.tipo || "",
      marca: String(get(f, "marca")).trim() || previo?.marca || "",
      modelo: String(get(f, "modelo")).trim() || previo?.modelo || "",
      serie,
      cliente: String(get(f, "cliente")).trim() || previo?.cliente || "",
      direccion: String(get(f, "direccion")).trim() || previo?.direccion || "",
      telefono: String(get(f, "telefono")).trim() || previo?.telefono || "",
      garantia_meses: aMeses(get(f, "garantia")) || previo?.garantia_meses || 0,
      mantenimientos_ofrecidos: Number(get(f, "ofrecidos")) || previo?.mantenimientos_ofrecidos || 0,
      fecha_entrega: aFecha(get(f, "fecha_entrega")) || previo?.fecha_entrega || null,
      cobertura: previo?.cobertura || "Garantía",
      notas: previo?.notas || "",
      demo: false,
    };
    if (!e.tipo && !serie && !e.cliente) return;
    if (!e.fecha_entrega) avisos.push(`Fila ${idx + 1}: sin fecha de venta o entrega, no se calcularon los mantenimientos que faltan.`);
    equipos.push(e);

    const existentesDelEquipo = existentes.servicios.filter((s) => s.equipo_id === e.id && s.tipo === "Mantenimiento preventivo");
    const plan = generarPreventivos(e);
    for (let k = 1; k <= Math.max(4, e.mantenimientos_ofrecidos); k++) {
      const fecha = aFecha(get(f, `m${k}_fecha`));
      const tecnico = get(f, `m${k}_tecnico`);
      const hoja = String(get(f, `m${k}_hoja`)).trim();
      const previoSrv = existentesDelEquipo.find((s) => s.numero === k);
      const planeado = plan.find((p) => p.numero === k);
      if (!fecha && !planeado && !previoSrv) continue;
      const fechaFinal = fecha || previoSrv?.fecha_programada || planeado?.fecha_programada;
      const hecho = !!fecha && fecha <= ref; // una fecha pasada en el Excel = mantenimiento hecho
      servicios.push({
        ...(previoSrv || {}),
        id: previoSrv?.id || uid(),
        equipo_id: e.id,
        tipo: "Mantenimiento preventivo",
        numero: k,
        fecha_programada: fechaFinal,
        fecha_realizada: hecho ? fecha : previoSrv?.fecha_realizada || null,
        tecnico_id: tecnicoPorNombre(tecnico) || previoSrv?.tecnico_id || null,
        estado: hecho ? "Realizado" : previoSrv?.estado || "Pendiente",
        hoja_servicio: previoSrv?.hoja_servicio || null,
        hoja_nombre: previoSrv?.hoja_nombre || null,
        notas: hoja ? `Hoja de servicio en Excel: ${hoja}` : previoSrv?.notas || "",
        demo: false,
      });
    }
  });
  return { equipos, servicios, nuevosTecnicos, avisos, actualizados: equipos.filter((e) => porSerie.has(norm(e.serie))).length };
}

export function descargarPlantilla() {
  const enc = [
    "Tipo de equipo", "Marca", "Modelo", "Número de serie", "Cliente", "Dirección", "Teléfono de contacto",
    "Fecha de venta", "Tiempo de garantía (meses)", "Mantenimientos ofrecidos",
    ...[1, 2, 3, 4].flatMap((k) => [`Mantenimiento ${k} fecha`, `Mantenimiento ${k} técnico`, `Mantenimiento ${k} hoja de servicio`]),
  ];
  const ej = ["Monitor de signos vitales", "MediScan", "MS-500", "MED-12345", "Hospital Roosevelt", "Zona 11", "2321-1000", "15/03/2025", 12, 4, "15/06/2025", "Juan Pérez", "HS-001"];
  const ws = XLSX.utils.aoa_to_sheet([enc, ej]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Equipos");
  XLSX.writeFile(wb, "Plantilla equipos Equimed.xlsx");
}
