import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as db from "./db.js";
import { crearDatosPrueba } from "./seed.js";
import { generarPreventivos, calcularAvisos } from "./logic.js";

const Ctx = createContext(null);
export const useTecnico = () => useContext(Ctx);

const VACIO = { tecnicos: [], equipos: [], servicios: [], ausencias: [], destinatarios: [], avisos: [] };

export function TecnicoProvider({ children }) {
  const [data, setData] = useState(VACIO);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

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
    quitarDatosPrueba: () => run(async () => {
      for (const t of ["servicios", "ausencias", "equipos", "tecnicos"]) await db.removeWhere(t, (r) => r.demo === true);
      localStorage.setItem("eq_prueba_cargada", "1");
    }),
  }), [recargar, run]);

  const avisos = useMemo(() => calcularAvisos(data.equipos, data.servicios), [data.equipos, data.servicios]);

  const value = { ...data, avisosActivos: avisos, cargando, error, setError, modo: db.MODE, ...acciones };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
