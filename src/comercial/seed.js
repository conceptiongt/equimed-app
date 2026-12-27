// Datos de prueba del módulo comercial (demo: true). Nombres de marcas y precios inventados.
import { uid } from "../tecnico/db.js";

export function crearComercialPrueba() {
  const esp = (nombre) => ({ id: uid(), nombre, activo: true });
  const especialidades = ["Neurología", "Anestesia", "Cardiología", "Monitoreo", "Cuidados intensivos", "Imagenología"].map(esp);
  const E = Object.fromEntries(especialidades.map((e) => [e.nombre, e.id]));

  // Tipos de cambio de ejemplo: hay que poner los reales en Base de datos > Monedas.
  const monedas = [
    { id: "GTQ", nombre: "Quetzal", simbolo: "Q", tipo_cambio: 1 },
    { id: "USD", nombre: "Dólar estadounidense", simbolo: "$", tipo_cambio: 7.75 },
    { id: "EUR", nombre: "Euro", simbolo: "€", tipo_cambio: 8.4 },
    { id: "JPY", nombre: "Yen japonés", simbolo: "¥", tipo_cambio: 0.052 },
  ].map((m) => ({ ...m, actualizado: new Date().toISOString() }));

  const marca = (nombre, esps) => ({ id: uid(), nombre, especialidad_ids: esps.map((n) => E[n]) });
  const pA = { id: uid(), nombre: "Proveedor Japón (prueba)", pais: "Japón", moneda: "USD", contacto: "", correo: "", telefono: "", activo: true, demo: true,
    marcas: [marca("NeuroTec", ["Neurología", "Cardiología", "Monitoreo"])] };
  const pB = { id: uid(), nombre: "Proveedor China (prueba)", pais: "China", moneda: "USD", contacto: "", correo: "", telefono: "", activo: true, demo: true,
    marcas: [marca("VitalCare", ["Monitoreo", "Anestesia"]), marca("SonoView", ["Imagenología"])] };
  const pC = { id: uid(), nombre: "Proveedor Alemania (prueba)", pais: "Alemania", moneda: "EUR", contacto: "", correo: "", telefono: "", activo: true, demo: true,
    marcas: [marca("AirMed", ["Anestesia", "Cuidados intensivos"])] };
  const proveedores = [pA, pB, pC];

  const prod = (tipo, codigo, nombre, prov, marcaObj, esps, descripcion, costo, pub, priv, extra = {}) => ({
    id: uid(), tipo, codigo, nombre, proveedor_id: prov.id, marca_id: marcaObj.id, modelo: "", especialidad_ids: esps.map((n) => E[n]),
    descripcion, costo, moneda: prov.moneda, precio_publico: pub, precio_privado: priv, imagen: null, compatibles: [], activo: true, demo: true, ...extra,
  });
  const eeg = prod("equipo", "EQ-EEG32", "Electroencefalógrafo de 32 canales", pA, pA.marcas[0], ["Neurología"], "Sistema de EEG digital de 32 canales con video sincronizado, software de análisis y estación de trabajo.", 18500, 245000, 225000);
  const ecg = prod("equipo", "EQ-ECG12", "Electrocardiógrafo de 12 derivaciones", pA, pA.marcas[0], ["Cardiología"], "Electrocardiógrafo de 12 derivaciones con interpretación automática e impresora térmica.", 2100, 28500, 25500);
  const mon = prod("equipo", "EQ-MS500", "Monitor de signos vitales", pB, pB.marcas[0], ["Monitoreo", "Cuidados intensivos"], "Monitor multiparámetro: ECG, SpO2, PNI, temperatura y respiración. Pantalla de 15 pulgadas.", 2300, 28500, 24000);
  const anes = prod("equipo", "EQ-AN7", "Máquina de anestesia", pC, pC.marcas[0], ["Anestesia"], "Estación de anestesia con ventilador integrado, dos vaporizadores y monitoreo de gases.", 21000, 310000, 285000);
  const vent = prod("equipo", "EQ-VP3000", "Ventilador mecánico", pC, pC.marcas[0], ["Cuidados intensivos"], "Ventilador para adulto y pediátrico, modos invasivos y no invasivos, pantalla táctil.", 13500, 185000, 165000);
  const eco = prod("equipo", "EQ-ECHO1", "Ecógrafo portátil", pB, pB.marcas[1], ["Imagenología"], "Ecógrafo portátil con sonda lineal y convexa, batería de 90 minutos.", 7200, 95000, 85000);
  const acc = (codigo, nombre, prov, m, esps, desc, costo, pub, priv, compat) => prod("accesorio", codigo, nombre, prov, m, esps, desc, costo, pub, priv, { compatibles: compat.map((x) => x.id) });
  const productos = [eeg, ecg, mon, anes, vent, eco,
    acc("AC-EEG-COPA", "Electrodos de copa (juego de 10)", pA, pA.marcas[0], ["Neurología"], "Electrodos de copa de oro reutilizables.", 120, 1850, 1650, [eeg]),
    acc("AC-EEG-GORRO", "Gorro de electrodos talla M", pA, pA.marcas[0], ["Neurología"], "Gorro con posiciones 10-20 para colocación rápida.", 260, 3900, 3500, [eeg]),
    acc("AC-ECG-PAPEL", "Papel térmico (caja de 10 rollos)", pA, pA.marcas[0], ["Cardiología"], "Papel térmico compatible con la impresora del electrocardiógrafo.", 35, 650, 580, [ecg]),
    acc("AC-ECG-CABLE5", "Cable de ECG de 5 derivaciones", pB, pB.marcas[0], ["Monitoreo", "Cardiología"], "Cable troncal de 5 derivaciones con conectores tipo broche.", 95, 1450, 1300, [mon, ecg]),
    acc("AC-SPO2-AD", "Sensor de SpO2 adulto", pB, pB.marcas[0], ["Monitoreo"], "Sensor de dedo reutilizable para adulto.", 70, 1100, 980, [mon]),
    acc("AC-PNI-BRAZ", "Brazalete de PNI adulto", pB, pB.marcas[0], ["Monitoreo"], "Brazalete reutilizable de una manguera.", 25, 420, 380, [mon]),
    acc("AC-CIRC-AD", "Circuito de paciente adulto", pC, pC.marcas[0], ["Anestesia", "Cuidados intensivos"], "Circuito desechable con trampa de agua.", 18, 350, 310, [anes, vent]),
    acc("AC-VAP-SEVO", "Vaporizador de sevoflurano", pC, pC.marcas[0], ["Anestesia"], "Vaporizador calibrado para sevoflurano.", 2900, 42000, 38500, [anes]),
    acc("AC-SONDA-LIN", "Sonda lineal adicional", pB, pB.marcas[1], ["Imagenología"], "Sonda lineal de alta frecuencia para vascular y partes blandas.", 1600, 22500, 20500, [eco]),
  ];

  const cli = (nombre, categoria, direccion, ciudad, telefono, contacto) => ({ id: uid(), nombre, categoria, direccion, ciudad, telefono, correo: "", contacto, activo: true, demo: true });
  const clientes = [
    cli("Hospital Roosevelt", "Público", "Calzada Roosevelt, Zona 11", "Guatemala", "2321-1000", "Compras"),
    cli("Hospital San Juan de Dios", "Público", "1a Avenida 10-50, Zona 1", "Guatemala", "2251-1200", "Adquisiciones"),
    cli("Clínica Santa Lucía", "Privado", "10 Calle 3-47, Zona 10", "Guatemala", "2367-4500", "Administración"),
    cli("Centro Médico Quetzaltenango", "Privado", "12 Avenida 6-23, Zona 1", "Quetzaltenango", "7767-1234", "Dirección médica"),
  ];

  // Parámetros del costeador (provisionales hasta definir la estructura de costeo)
  const ajustes = [
    { id: "costeo", flete_pct: 8, seguro_pct: 1.5, dai_pct: 0, aduana_pct: 3, otros_pct: 2, margen_publico_pct: 35, margen_privado_pct: 25 },
    { id: "textos", introduccion: "Por este medio nos complace presentarle la siguiente cotización, de acuerdo con su solicitud:",
      condiciones: "Precios en quetzales, incluyen IVA.\nTiempo de entrega: a convenir según disponibilidad.\nGarantía: según lo indicado para cada equipo.\nValidez de la oferta: 30 días.",
      firma: "Departamento comercial · EQUIMED" },
  ];
  return { especialidades, monedas, proveedores, productos, clientes, ajustes };
}
