import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as db from "./db.js";
import { crearDatosPrueba } from "./seed.js";
import { crearComercialPrueba } from "../comercial/seed.js";
import { generarPreventivos, calcularAvisos } from "./logic.js";

const Ctx = createContext(null);
export const useTecnico = () => useContext(Ctx);

const VACIO = Object.fromEntries(db.TABLES.map((t) => [t, []]));

export function TecnicoProvider({ children, usuario }) {
  const [data, setData] = useState(VACIO);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  // Filtro global por especialidad ("" = todas), recordado en este navegador
  const [especialidad, setEspecialidadState] = useState(() => localStorage.getItem("eq_especialidad") || "");
  const setEspecialidad = (v) => { localStorage.setItem("eq_especialidad", v); setEspecialidadState(v); };

  const recargar = useCallback(async () => {
    try {
      const entries = await Promise.all(db.TABLES.map(async (t) => [t, await db.list(t)]));
      let d = Object.fromEntries(entries);
      // En modo navegador, la primera vez se cargan datos de prueba para poder ver la plataforma.
      if (db.MODE === "local" && !d.equipos.length && !localStorage.getItem("eq_prueba_cargada")) {
        const p = crearDatosPrueba();
        await Promise.all(Object.entries(p).map(([t, rows]) => db.upsertMany(t, rows)));
        localStorage.setItem("eq_prueba_cargada", "1");
        d = { ...d, ...p };
      }
      if (db.MODE === "local" && !d.especialidades.length && !localStorage.getItem("eq_comercial_prueba")) {
        const p = crearComercialPrueba();
        await Promise.all(Object.entries(p).map(([t, rows]) => db.upsertMany(t, rows)));
        localStorage.setItem("eq_comercial_prueba", "1");
        // Liga los equipos de prueba del control técnico a una especialidad de prueba
        const esp = Object.fromEntries(p.especialidades.map((e) => [e.nombre, e.id]));
        const porTipo = { "Ventilador mecánico": "Cuidados intensivos", "Monitor de signos vitales": "Monitoreo", Desfibrilador: "Cardiología", "Bomba de infusión": "Cuidados intensivos", "Ecógrafo portátil": "Imagenología", Electrocardiógrafo: "Cardiología", Autoclave: "Anestesia" };
        const eqs = d.equipos.filter((e) => e.demo && !e.especialidad_id && porTipo[e.tipo]).map((e) => ({ ...e, especialidad_id: esp[porTipo[e.tipo]] }));
        if (eqs.length) { await db.upsertMany("equipos", eqs); d.equipos = d.equipos.map((e) => eqs.find((x) => x.id === e.id) || e); }
        d = { ...d, ...p };
      }
      setData({ ...VACIO, ...d });
      setError(null);
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { recargar(); }, [recargar]);

  const run = useCallback(async (fn) => {
    try {
      const r = await fn();
      await recargar();
      return r;
    } catch (e) {
      setError(e.message || String(e));
      throw e;
    }
  }, [recargar]);

  const acciones = useMemo(() => ({
    recargar,
    // Al crear un equipo se generan sus mantenimientos preventivos según la garantía.
    guardarEquipo: (equipo, { generar } = {}) => run(async () => {
      const e = await db.upsert("equipos", { ...equipo, id: equipo.id || db.uid() });
      if (generar) await db.upsertMany("servicios", generarPreventivos(e));
      return e;
    }),
    guardarServicio: (s) => run(() => db.upsert("servicios", s)),
    guardarServicios: (rows) => run(() => db.upsertMany("servicios", rows)),
    guardarTecnico: (t) => run(() => db.upsert("tecnicos", t)),
    guardarAusencia: (a) => run(() => db.upsert("ausencias", a)),
    quitarAusencia: (id) => run(() => db.removeWhere("ausencias", (a) => a.id === id)),
    guardarDestinatario: (d) => run(() => db.upsert("destinatarios", d)),
    subirHoja: async (servicio, file) => {
      const path = await db.uploadFile(file);
      return run(() => db.upsert("servicios", { ...servicio, hoja_servicio: path, hoja_nombre: file.name }));
    },
    verHoja: (path) => db.fileUrl(path),
    importar: ({ equipos, servicios, nuevosTecnicos }) => run(async () => {
      await db.upsertMany("tecnicos", nuevosTecnicos);
      await db.upsertMany("equipos", equipos);
      await db.upsertMany("servicios", servicios);
    }),
    cargarDatosPrueba: () => run(async () => {
      const p = crearDatosPrueba();
      await Promise.all(Object.entries(p).map(([t, rows]) => db.upsertMany(t, rows)));
    }),
    // Quita solo lo marcado como prueba (demo: true). Nunca toca datos reales.
    // Genéricos para el módulo comercial (nunca borran: lo que ya no se usa se marca inactivo)
    guardar: (tabla, row) => run(() => db.upsert(tabla, row)),
    guardarVarios: (tabla, rows) => run(() => db.upsertMany(tabla, rows)),
    subirArchivo: (file) => db.uploadFile(file),
    // Cambios de costo o precio base: siempre con motivo, fecha, hora y usuario en el historial.
    cambiarCostos: (cambios, motivo, quien) => run(async () => {
      if (!motivo || !motivo.trim()) throw new Error("Escribe el motivo del cambio.");
      const ahora = new Date().toISOString();
      const hist = [];
      const prods = [];
      cambios.forEach(({ producto, nuevo, extra }) => {
        const campos = Object.keys(nuevo).filter((k) => (k === "moneda" ? (producto[k] || "") !== (nuevo[k] || "") : Number(producto[k] || 0) !== Number(nuevo[k] || 0)));
        if (!campos.length) { if (extra) prods.push({ ...producto, ...extra }); return; }
        campos.filter((k) => k !== "moneda").forEach((k) => hist.push({
          producto_id: producto.id, campo: k, antes: Number(producto[k] || 0), despues: Number(nuevo[k] || 0),
          moneda: k === "costo" ? (nuevo.moneda || producto.moneda) : "GTQ", motivo: motivo.trim(), usuario: quien || "", fecha_hora: ahora,
        }));
        prods.push({ ...producto, ...(extra || {}), ...nuevo });
      });
      await db.upsertMany("costos_historial", hist);
      await db.upsertMany("productos", prods);
      return hist.length;
    }),
    cambiarTipoCambio: (moneda, tasa, motivo, quien) => run(async () => {
      if (!motivo || !motivo.trim()) throw new Error("Escribe el motivo del cambio.");
      await db.upsert("tipos_cambio_hist", { moneda: moneda.id, antes: Number(moneda.tipo_cambio), despues: Number(tasa), motivo: motivo.trim(), usuario: quien || "", fecha_hora: new Date().toISOString() });
      await db.upsert("monedas", { ...moneda, tipo_cambio: Number(tasa), actualizado: new Date().toISOString() });
    }),
    quitarDatosPrueba: () => run(async () => {
      for (const t of ["servicios", "ausencias", "equipos", "tecnicos"]) await db.removeWhere(t, (r) => r.demo === true);
      localStorage.setItem("eq_prueba_cargada", "1");
    }),
    quitarComercialPrueba: () => run(async () => {
      for (const t of ["cotizaciones", "importaciones", "costos_historial", "productos", "clientes", "proveedores"]) await db.removeWhere(t, (r) => r.demo === true);
      localStorage.setItem("eq_comercial_prueba", "1");
    }),
  }), [recargar, run]);

  const avisos = useMemo(() => calcularAvisos(data.equipos, data.servicios), [data.equipos, data.servicios]);

  const value = { ...data, avisosActivos: avisos, cargando, error, setError, modo: db.MODE, especialidad, setEspecialidad, usuario: usuario || "", ...acciones };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
