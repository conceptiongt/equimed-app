// Datos de prueba (marcados con demo: true). Se pueden quitar desde "Importar Excel".
import { uid } from "./db.js";
import { generarPreventivos, hoy, addDays, diffDays } from "./logic.js";

let s = 7;
const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
const pick = (a) => a[Math.floor(rnd() * a.length)];

const HOSPITALES = [
  { cliente: "Hospital Roosevelt", direccion: "Calzada Roosevelt, Zona 11", telefono: "2321-1000" },
  { cliente: "Hospital San Juan de Dios", direccion: "1a Avenida 10-50, Zona 1", telefono: "2251-1200" },
  { cliente: "Clínica Santa Lucía", direccion: "10 Calle 3-47, Zona 10", telefono: "2367-4500" },
  { cliente: "Centro Médico Quetzaltenango", direccion: "12 Avenida 6-23, Zona 1, Xela", telefono: "7767-1234" },
  { cliente: "Hospital Regional de Escuintla", direccion: "Km 59 Carretera al Pacífico", telefono: "7888-0000" },
  { cliente: "Sanatorio Nuestra Señora", direccion: "6a Avenida 7-20, Zona 9", telefono: "2334-5566" },
];
const EQUIPOS = [
  { tipo: "Ventilador mecánico", marca: "VentPro", modelo: "3000" },
  { tipo: "Monitor de signos vitales", marca: "MediScan", modelo: "MS-500" },
  { tipo: "Desfibrilador", marca: "CardioLife", modelo: "DEF-200" },
  { tipo: "Bomba de infusión", marca: "InfuMed", modelo: "BI-100" },
  { tipo: "Ecógrafo portátil", marca: "EchoVision", modelo: "P1" },
  { tipo: "Electrocardiógrafo", marca: "CardioLine", modelo: "ECG-12" },
  { tipo: "Autoclave", marca: "SteriTech", modelo: "AC-75" },
];

export function crearDatosPrueba() {
  s = 7;
  const tecnicos = Array.from({ length: 13 }, (_, i) => ({
    id: uid(),
    nombre: `Técnico ${String(i + 1).padStart(2, "0")} (prueba)`,
    telefono: "",
    correo: "",
    especialidad: pick(["Biomédico", "Electromecánico", "Imagenología", "General"]),
    activo: true,
    demo: true,
  }));

  const ref = hoy();
  const equipos = [];
  const servicios = [];
  for (let i = 0; i < 48; i++) {
    const h = pick(HOSPITALES);
    const eq = pick(EQUIPOS);
    const garantia = pick([12, 12, 24]);
    const fecha_entrega = addDays("2025-01-10", Math.floor(rnd() * 650));
    const e = {
      id: uid(),
      ...eq,
      serie: `${eq.marca.slice(0, 3).toUpperCase()}-${String(10000 + Math.floor(rnd() * 89999))}`,
      ...h,
      fecha_entrega,
      garantia_meses: garantia,
      mantenimientos_ofrecidos: pick([2, 3, 4, 4]),
      cobertura: pick(["Garantía", "Garantía", "Contrato", "Por requerimiento"]),
      notas: "",
      demo: true,
    };
    equipos.push(e);
    servicios.push({
      id: uid(), equipo_id: e.id, tipo: "Instalación", numero: null,
      fecha_programada: fecha_entrega, fecha_realizada: fecha_entrega,
      tecnico_id: pick(tecnicos).id, estado: "Realizado", hoja_servicio: null, hoja_nombre: null, notas: "", demo: true,
    });
    generarPreventivos(e).forEach((p) => {
      const d = diffDays(p.fecha_programada, ref);
      const row = { ...p, id: uid() };
      if (d < -20 || (d < 0 && rnd() < 0.6)) {
        row.estado = "Realizado"; row.fecha_realizada = p.fecha_programada; row.tecnico_id = pick(tecnicos).id;
      } else if (d >= 0 && d <= 30 && rnd() < 0.6) {
        row.estado = "Programado"; row.tecnico_id = pick(tecnicos).id;
      }
      servicios.push(row);
    });
  }
  // Algunas reparaciones abiertas y servicios de esta semana para ver la agenda ocupada.
  for (let i = 0; i < 6; i++) {
    const e = pick(equipos);
    servicios.push({
      id: uid(), equipo_id: e.id, tipo: pick(["Reparación", "Garantía"]), numero: null,
      fecha_programada: addDays(ref, Math.floor(rnd() * 6)), fecha_realizada: null,
      tecnico_id: rnd() < 0.7 ? pick(tecnicos).id : null, estado: "Programado",
      hoja_servicio: null, hoja_nombre: null, notas: "Reporte del hospital (prueba)", demo: true,
    });
  }
  const ausencias = [
    { id: uid(), tecnico_id: tecnicos[3].id, desde: ref, hasta: addDays(ref, 2), motivo: "Vacaciones (prueba)", demo: true },
  ];
  return { tecnicos, equipos, servicios, ausencias };
}

