import { useEffect, useState } from "react";
import { C } from "../tecnico/theme.js";
import { useTecnico } from "../tecnico/store.jsx";
import { fileUrl } from "../tecnico/db.js";
import { Modal, Btn, Field, Textarea, Select } from "../tecnico/ui.jsx";

// ---------- Especialidad ----------
export const enEspecialidad = (item, esp) => !esp || (item.especialidad_ids || []).includes(esp);
export const proveedorEsps = (p) => [...new Set((p.marcas || []).flatMap((m) => m.especialidad_ids || []))];
export const proveedorEnEsp = (p, esp) => !esp || proveedorEsps(p).includes(esp);
export const nombresEsp = (ids, especialidades) => (ids || []).map((id) => especialidades.find((e) => e.id === id)?.nombre).filter(Boolean).join(", ");

// Selector global (en la barra de arriba). Filtra cotizaciones, catálogo, importaciones, costeador y equipos.
export function FiltroEspecialidad({ compacto }) {
  const t = useTecnico();
  const activas = t.especialidades.filter((e) => e.activo !== false).sort((a, b) => a.nombre.localeCompare(b.nombre));
  return (
    <select value={t.especialidad} onChange={(e) => t.setEspecialidad(e.target.value)} title="Filtrar por especialidad"
      style={{ padding: "6px 8px", border: `1px solid ${t.especialidad ? C.primary : C.g300}`, borderRadius: 8, fontSize: 12, background: t.especialidad ? "#E3F2FD" : "white", color: C.g900, maxWidth: compacto ? 130 : 200 }}>
      <option value="">Todas las especialidades</option>
      {activas.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
    </select>
  );
}

// Casillas para elegir varias especialidades
export function EspecialidadesCheck({ value = [], onChange, solo }) {
  const t = useTecnico();
  const lista = t.especialidades.filter((e) => e.activo !== false && (!solo || solo.includes(e.id))).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
      {lista.map((e) => (
        <button key={e.id} type="button" onClick={() => toggle(e.id)}
          style={{ border: `1px solid ${value.includes(e.id) ? C.primary : C.g300}`, background: value.includes(e.id) ? "#E3F2FD" : "white", color: value.includes(e.id) ? C.primary : C.g700, borderRadius: 16, padding: "4px 10px", fontSize: 12, cursor: "pointer" }}>
          {value.includes(e.id) ? "✓ " : ""}{e.nombre}
        </button>
      ))}
      {!lista.length && <span style={{ fontSize: 12, color: C.g500 }}>Primero crea especialidades.</span>}
    </div>
  );
}

// ---------- Motivo obligatorio ----------
export function MotivoModal({ titulo, resumen, onConfirm, onClose }) {
  const [motivo, setMotivo] = useState("");
  const [tipo, setTipo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const final = [tipo, motivo.trim()].filter(Boolean).join(": ");
  return (
    <Modal title={titulo || "¿Por qué cambia?"} width={520} onClose={onClose}
      footer={<><Btn kind="ghost" onClick={onClose}>Cancelar</Btn>
        <Btn disabled={!motivo.trim() || guardando} onClick={async () => { setGuardando(true); try { await onConfirm(final); onClose(); } finally { setGuardando(false); } }}>Guardar con este motivo</Btn></>}>
      {resumen && <div style={{ fontSize: 13, color: C.g700, marginBottom: 12, whiteSpace: "pre-line" }}>{resumen}</div>}
      <Field label="Tipo de cambio">
        <Select value={tipo} onChange={(e) => setTipo(e.target.value)} options={[{ value: "", label: "Elige…" }, "Aumento del proveedor", "Cambio en tipo de cambio", "Nueva importación", "Descuento o promoción", "Corrección de dato", "Otro"]} />
      </Field>
      <div style={{ height: 10 }} />
      <Field label="Motivo (obligatorio)">
        <Textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: el proveedor subió 5 % su lista de enero" />
      </Field>
      <p style={{ fontSize: 11, color: C.g500, marginBottom: 0 }}>Queda en el historial con fecha, hora y quién lo cambió.</p>
    </Modal>
  );
}

// ---------- Imágenes ----------
const cache = new Map();
export function useImagen(path) {
  const [url, setUrl] = useState(() => (path ? cache.get(path) : null));
  useEffect(() => {
    let vivo = true;
    if (!path) { setUrl(null); return; }
    if (cache.has(path)) { setUrl(cache.get(path)); return; }
    fileUrl(path).then((u) => { if (u) cache.set(path, u); if (vivo) setUrl(u); }).catch(() => {});
    return () => { vivo = false; };
  }, [path]);
  return url;
}

export function Imagen({ path, size = 56, radius = 8, style }) {
  const url = useImagen(path);
  return (
    <div style={{ width: size, height: size, borderRadius: radius, background: C.g100, border: `1px solid ${C.g200}`, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", flexShrink: 0, ...style }}>
      {url ? <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : <span style={{ fontSize: size / 3, color: C.g300 }}>▣</span>}
    </div>
  );
}

// Reduce la foto antes de guardarla (máx. 1200 px, JPEG) para que ocupe poco.
export async function reducirImagen(file, max = 1200) {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") return file;
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * k);
  canvas.height = Math.round(img.height * k);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.85));
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
}

export function SubirImagen({ path, onChange, size = 96 }) {
  const t = useTecnico();
  const [subiendo, setSubiendo] = useState(false);
  return (
    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
      <Imagen path={path} size={size} />
      <label style={{ fontSize: 12, color: C.primary, cursor: "pointer", fontWeight: 600 }}>
        {subiendo ? "Subiendo…" : path ? "Cambiar imagen" : "Subir imagen"}
        <input type="file" accept="image/*" style={{ display: "none" }} onChange={async (e) => {
          const f = e.target.files[0];
          if (!f) return;
          setSubiendo(true);
          try { onChange(await t.subirArchivo(await reducirImagen(f))); } finally { setSubiendo(false); }
        }} />
      </label>
    </div>
  );
}

export const fmtFechaHora = (iso) => (iso ? new Date(iso).toLocaleString("es-GT", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
