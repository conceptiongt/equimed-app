// Capa de datos del módulo técnico.
// - Si existen VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY, guarda en Supabase (tablas eq_*).
// - Si no, guarda en el navegador (IndexedDB) para poder probar sin base de datos.
import { createClient } from "@supabase/supabase-js";

const ENV = import.meta.env || {};
const URL = ENV.VITE_SUPABASE_URL;
const KEY = ENV.VITE_SUPABASE_ANON_KEY;

export const TABLES = [
  // Control técnico
  "tecnicos", "equipos", "servicios", "ausencias", "destinatarios", "avisos",
  // Comercial: catálogo, cotizaciones, importaciones y costeo
  "especialidades", "proveedores", "monedas", "tipos_cambio_hist", "productos", "costos_historial",
  "clientes", "cotizaciones", "importaciones", "ajustes",
];
const BUCKET = "eq-hojas-servicio";

export const supabase = URL && KEY ? createClient(URL, KEY) : null;
export const MODE = supabase ? "supabase" : "local";

export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

// ---------- IndexedDB (modo navegador) ----------
const IDB_NAME = "equimed-tecnico";
let idbPromise = null;
function idb() {
  if (!idbPromise) {
    idbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains("kv")) d.createObjectStore("kv");
        if (!d.objectStoreNames.contains("files")) d.createObjectStore("files");
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return idbPromise;
}
async function idbGet(store, key) {
  const d = await idb();
  return new Promise((res, rej) => {
    const r = d.transaction(store).objectStore(store).get(key);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbSet(store, key, value) {
  const d = await idb();
  return new Promise((res, rej) => {
    const tx = d.transaction(store, "readwrite");
    tx.objectStore(store).put(value, key);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}

// ---------- API común ----------
export async function list(table) {
  if (supabase) {
    const rows = [];
    const page = 1000;
    for (let from = 0; ; from += page) {
      const { data, error } = await supabase.from(`eq_${table}`).select("*").range(from, from + page - 1);
      if (error) throw error;
      rows.push(...data);
      if (data.length < page) break;
    }
    return rows;
  }
  return (await idbGet("kv", table)) || [];
}

export async function upsertMany(table, rows) {
  const clean = rows.map((r) => ({ ...r, id: r.id || uid() }));
  if (!clean.length) return [];
  if (supabase) {
    const out = [];
    for (let i = 0; i < clean.length; i += 500) {
      const { data, error } = await supabase.from(`eq_${table}`).upsert(clean.slice(i, i + 500)).select();
      if (error) throw error;
      out.push(...data);
    }
    return out;
  }
  const current = await list(table);
  const map = new Map(current.map((r) => [r.id, r]));
  clean.forEach((r) => map.set(r.id, { ...map.get(r.id), ...r }));
  await idbSet("kv", table, [...map.values()]);
  return clean;
}

export async function upsert(table, row) {
  return (await upsertMany(table, [row]))[0];
}

// Solo se usa desde acciones que la usuaria confirma en pantalla.
export async function removeWhere(table, predicate) {
  const current = await list(table);
  const toRemove = current.filter(predicate).map((r) => r.id);
  if (!toRemove.length) return 0;
  if (supabase) {
    for (let i = 0; i < toRemove.length; i += 200) {
      const { error } = await supabase.from(`eq_${table}`).delete().in("id", toRemove.slice(i, i + 200));
      if (error) throw error;
    }
  } else {
    await idbSet("kv", table, current.filter((r) => !toRemove.includes(r.id)));
  }
  return toRemove.length;
}

// Hoja de servicio escaneada (PDF o imagen)
export async function uploadFile(file) {
  const ext = (file.name.split(".").pop() || "bin").toLowerCase();
  const path = `${new Date().getFullYear()}/${uid()}.${ext}`;
  if (supabase) {
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type });
    if (error) throw error;
  } else {
    await idbSet("files", path, file);
  }
  return path;
}

export async function fileUrl(path) {
  if (!path) return null;
  if (supabase) {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60 * 10);
    if (error) throw error;
    return data.signedUrl;
  }
  const blob = await idbGet("files", path);
  return blob ? window.URL.createObjectURL(blob) : null;
}

// Sesión (solo modo Supabase): usuarios creados en Supabase Auth, sin contraseñas en el código.
export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.user;
}
export async function currentUser() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user || null;
}
export async function signOut() {
  if (supabase) await supabase.auth.signOut();
}
