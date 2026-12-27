import { useMemo, useState } from "react";
import { C } from "../tecnico/theme.js";
import { useTecnico } from "../tecnico/store.jsx";
import { Page, Btn, Badge, Modal, Field, Input, Select, Textarea, Card, grid, useIsMobile, MCard } from "../tecnico/ui.jsx";
import { enEspecialidad, nombresEsp, EspecialidadesCheck, SubirImagen, Imagen, MotivoModal, fmtFechaHora } from "./comun.jsx";
import { money } from "./costeo.js";

const CAMPOS_PRECIO = ["costo", "precio_publico", "precio_privado"];
const NOMBRE_CAMPO = { costo: "Costo", precio_publico: "Precio público", precio_privado: "Precio privado" };

export function Historial({ productoId }) {
  const t = useTecnico();
  const h = t.costos_historial.filter((x) => x.producto_id === productoId).sort((a, b) => (b.fecha_hora || "").localeCompare(a.fecha_hora || ""));
  if (!h.length) return <p style={{ fontSize: 12, color: C.g500, margin: 0 }}>Sin cambios registrados.</p>;
  return h.map((x) => {
    const pct = x.antes ? ((x.despues - x.antes) / x.antes) * 100 : null;
    return (
      <div key={x.id} style={{ padding: "8px 0", borderTop: `1px solid ${C.g100}`, fontSize: 12 }}>
        <div><b>{NOMBRE_CAMPO[x.campo] || x.campo}</b>: {money(x.antes, x.moneda)} → <b>{money(x.despues, x.moneda)}</b>
          {pct !== null && <span style={{ color: pct > 0 ? C.danger : C.success, fontWeight: 600 }}> ({pct > 0 ? "+" : ""}{pct.toFixed(1)} %)</span>}</div>
        <div style={{ color: C.g500 }}>{fmtFechaHora(x.fecha_hora)}{x.usuario ? ` · ${x.usuario}` : ""}</div>
        <div style={{ color: C.g700 }}>{x.motivo}</div>
      </div>
    );
  });
}

function ProductoModal({ producto, onClose }) {
  const t = useTecnico();
  const nuevo = !producto.id;
  const [f, setF] = useState({
    tipo: "equipo", codigo: "", nombre: "", proveedor_id: "", marca_id: "", modelo: "", especialidad_ids: t.especialidad ? [t.especialidad] : [],
    descripcion: "", costo: 0, moneda: "USD", precio_publico: 0, precio_privado: 0, imagen: null, compatibles: [], activo: true, demo: false, ...producto,
  });
  const [pedirMotivo, setPedirMotivo] = useState(false);
  const [buscarEq, setBuscarEq] = useState("");
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const prov = t.proveedores.find((p) => p.id === f.proveedor_id);
  const marca = prov?.marcas?.find((m) => m.id === f.marca_id);
  const equipos = t.productos.filter((p) => p.tipo === "equipo" && p.id !== f.id && p.activo !== false);
  const equiposVisibles = equipos.filter((e) => (!f.especialidad_ids.length || (e.especialidad_ids || []).some((id) => f.especialidad_ids.includes(id)) || f.compatibles.includes(e.id))
    && (!buscarEq || `${e.codigo} ${e.nombre}`.toLowerCase().includes(buscarEq.toLowerCase())));
  const accesoriosDeEste = t.productos.filter((p) => p.tipo === "accesorio" && (p.compatibles || []).includes(f.id));
  const cambiosPrecio = !nuevo && CAMPOS_PRECIO.some((k) => Number(producto[k] || 0) !== Number(f[k] || 0)) || (!nuevo && producto.moneda !== f.moneda);
  const dup = f.codigo && t.productos.some((p) => p.id !== f.id && p.codigo?.toLowerCase() === f.codigo.trim().toLowerCase());

  const elegirProveedor = (id) => {
    const p = t.proveedores.find((x) => x.id === id);
    setF((x) => ({ ...x, proveedor_id: id, marca_id: p?.marcas?.[0]?.id || "", moneda: p?.moneda || x.moneda,
      especialidad_ids: x.especialidad_ids.length ? x.especialidad_ids : (p?.marcas?.[0]?.especialidad_ids || []) }));
  };
  const guardarSinPrecios = async () => {
    const base = nuevo ? f : { ...f, costo: producto.costo, moneda: producto.moneda, precio_publico: producto.precio_publico, precio_privado: producto.precio_privado };
    return t.guardar("productos", { ...base, costo: Number(base.costo) || 0, precio_publico: Number(base.precio_publico) || 0, precio_privado: Number(base.precio_privado) || 0 });
  };
  const guardar = async () => {
    if (cambiosPrecio) { setPedirMotivo(true); return; }
    await guardarSinPrecios();
    onClose();
  };

  return (
    <>
      <Modal title={nuevo ? "Nuevo producto" : f.nombre} width={820} onClose={onClose}
        footer={<><Btn kind="ghost" onClick={onClose}>Cancelar</Btn><Btn disabled={!f.nombre.trim() || dup} onClick={guardar}>{cambiosPrecio ? "Guardar (pide motivo)" : "Guardar"}</Btn></>}>
        <div className="eq-grid" style={grid(3)}>
          <Field label="Tipo"><Select value={f.tipo} onChange={(e) => set("tipo", e.target.value)} options={[{ value: "equipo", label: "Equipo principal" }, { value: "accesorio", label: "Accesorio" }]} /></Field>
          <Field label="Código">
            <Input value={f.codigo} onChange={(e) => set("codigo", e.target.value)} />
            {dup && <span style={{ fontSize: 11, color: C.danger }}>Ese código ya existe</span>}
          </Field>
          <Field label="Estado"><Select value={f.activo === false ? "no" : "si"} onChange={(e) => set("activo", e.target.value === "si")} options={[{ value: "si", label: "Activo" }, { value: "no", label: "Inactivo (no sale al cotizar)" }]} /></Field>
          <Field label="Nombre" span={3}><Input value={f.nombre} onChange={(e) => set("nombre", e.target.value)} /></Field>
          <Field label="Proveedor"><Select value={f.proveedor_id} onChange={(e) => elegirProveedor(e.target.value)} options={[{ value: "", label: "Elige…" }, ...t.proveedores.filter((p) => p.activo !== false || p.id === f.proveedor_id).map((p) => ({ value: p.id, label: p.nombre }))]} /></Field>
          <Field label="Marca"><Select value={f.marca_id} onChange={(e) => { const m = prov?.marcas?.find((x) => x.id === e.target.value); setF((x) => ({ ...x, marca_id: e.target.value, especialidad_ids: x.especialidad_ids.length ? x.especialidad_ids : m?.especialidad_ids || [] })); }} options={[{ value: "", label: prov ? "Elige…" : "Primero el proveedor" }, ...(prov?.marcas || []).map((m) => ({ value: m.id, label: m.nombre }))]} /></Field>
          <Field label="Modelo"><Input value={f.modelo} onChange={(e) => set("modelo", e.target.value)} /></Field>
          <Field label="Especialidades" span={3}><EspecialidadesCheck value={f.especialidad_ids} onChange={(v) => set("especialidad_ids", v)} />
            {marca && <span style={{ fontSize: 11, color: C.g500 }}>La marca {marca.nombre} maneja: {nombresEsp(marca.especialidad_ids, t.especialidades) || "—"}</span>}</Field>
          <Field label="Descripción base (la que sale en la cotización)" span={3}><Textarea rows={4} value={f.descripcion} onChange={(e) => set("descripcion", e.target.value)} /></Field>
          <Field label="Imagen" span={3}><SubirImagen path={f.imagen} onChange={(p) => set("imagen", p)} /></Field>
        </div>

        <Card title="Costo y precios base" style={{ marginTop: 16 }} pad={14}>
          <div className="eq-grid" style={grid(4)}>
            <Field label="Costo del proveedor"><Input type="number" step="0.01" value={f.costo} onChange={(e) => set("costo", e.target.value)} /></Field>
            <Field label="Moneda"><Select value={f.moneda} onChange={(e) => set("moneda", e.target.value)} options={t.monedas.map((m) => m.id)} /></Field>
            <Field label="Precio público (Q)"><Input type="number" step="0.01" value={f.precio_publico} onChange={(e) => set("precio_publico", e.target.value)} /></Field>
            <Field label="Precio privado (Q)"><Input type="number" step="0.01" value={f.precio_privado} onChange={(e) => set("precio_privado", e.target.value)} /></Field>
          </div>
          {!nuevo && <p style={{ fontSize: 11, color: C.g500, marginBottom: 0 }}>Si cambias el costo o un precio, te pido el motivo y queda en el historial.</p>}
        </Card>

        {f.tipo === "accesorio" && (
          <Card title={`Compatible con (${f.compatibles.length})`} style={{ marginTop: 16 }} pad={14}>
            <Input placeholder="Buscar equipo" value={buscarEq} onChange={(e) => setBuscarEq(e.target.value)} />
            <div style={{ maxHeight: 220, overflowY: "auto", marginTop: 8 }}>
              {equiposVisibles.map((e) => (
                <label key={e.id} style={{ display: "flex", gap: 8, alignItems: "center", padding: "6px 0", fontSize: 13, cursor: "pointer" }}>
                  <input type="checkbox" checked={f.compatibles.includes(e.id)} onChange={() => set("compatibles", f.compatibles.includes(e.id) ? f.compatibles.filter((x) => x !== e.id) : [...f.compatibles, e.id])} />
                  <Imagen path={e.imagen} size={28} radius={4} /> {e.codigo} · {e.nombre}
                </label>
              ))}
              {!equiposVisibles.length && <span style={{ fontSize: 12, color: C.g500 }}>No hay equipos de esas especialidades.</span>}
            </div>
          </Card>
        )}
        {f.tipo === "equipo" && !nuevo && (
          <Card title={`Accesorios compatibles (${accesoriosDeEste.length})`} style={{ marginTop: 16 }} pad={14}>
            {accesoriosDeEste.map((a) => <div key={a.id} style={{ fontSize: 13, padding: "4px 0" }}>{a.codigo} · {a.nombre}</div>)}
            {!accesoriosDeEste.length && <span style={{ fontSize: 12, color: C.g500 }}>Para ligar un accesorio, ábrelo y marca este equipo en «Compatible con».</span>}
          </Card>
        )}
        {!nuevo && <Card title="Historial de costo y precios" style={{ marginTop: 16 }} pad={14}><Historial productoId={f.id} /></Card>}
      </Modal>
      {pedirMotivo && (
        <MotivoModal titulo="Motivo del cambio de costo o precio"
          resumen={CAMPOS_PRECIO.filter((k) => Number(producto[k] || 0) !== Number(f[k] || 0)).map((k) => `${NOMBRE_CAMPO[k]}: ${money(producto[k], k === "costo" ? producto.moneda : "GTQ")} → ${money(f[k], k === "costo" ? f.moneda : "GTQ")}`).join("\n")}
          onClose={() => setPedirMotivo(false)}
          onConfirm={async (motivo) => {
            await guardarSinPrecios();
            const actual = { ...producto, ...f, costo: producto.costo, moneda: producto.moneda, precio_publico: producto.precio_publico, precio_privado: producto.precio_privado };
            await t.cambiarCostos([{ producto: actual, nuevo: { costo: Number(f.costo) || 0, moneda: f.moneda, precio_publico: Number(f.precio_publico) || 0, precio_privado: Number(f.precio_privado) || 0 } }], motivo, t.usuario);
            onClose();
          }} />
      )}
    </>
  );
}

export default function Catalogo() {
  const t = useTecnico();
  const movil = useIsMobile();
  const [tipo, setTipo] = useState("equipo");
  const [q, setQ] = useState("");
  const [prov, setProv] = useState("");
  const [inactivos, setInactivos] = useState(false);
  const [editar, setEditar] = useState(null);
  const marcaNombre = useMemo(() => new Map(t.proveedores.flatMap((p) => (p.marcas || []).map((m) => [m.id, m.nombre]))), [t.proveedores]);
  const lista = t.productos.filter((p) => (tipo === "todos" || p.tipo === tipo) && enEspecialidad(p, t.especialidad) && (inactivos || p.activo !== false)
    && (!prov || p.proveedor_id === prov) && (!q || `${p.codigo} ${p.nombre} ${p.modelo} ${marcaNombre.get(p.marca_id) || ""}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
  const accesoriosDe = (id) => t.productos.filter((a) => a.tipo === "accesorio" && (a.compatibles || []).includes(id)).length;

  return (
    <Page title="Catálogo de equipos y accesorios" subtitle={t.especialidad ? `Especialidad: ${nombresEsp([t.especialidad], t.especialidades)}` : `${t.productos.length} productos`}
      actions={<Btn onClick={() => setEditar({ tipo: tipo === "accesorio" ? "accesorio" : "equipo" })}>+ Nuevo {tipo === "accesorio" ? "accesorio" : "equipo"}</Btn>}>
      <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
        {[["equipo", "Equipos"], ["accesorio", "Accesorios"], ["todos", "Todos"]].map(([id, l]) => <Btn key={id} small kind={tipo === id ? "primary" : "ghost"} onClick={() => setTipo(id)}>{l}</Btn>)}
        <label style={{ fontSize: 12, color: C.g700, display: "flex", alignItems: "center", gap: 4 }}><input type="checkbox" checked={inactivos} onChange={(e) => setInactivos(e.target.checked)} /> Ver inactivos</label>
      </div>
      <div className="eq-grid" style={{ ...grid(2), marginBottom: 14 }}>
        <Input placeholder="Buscar por código, nombre, modelo o marca" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select value={prov} onChange={(e) => setProv(e.target.value)} options={[{ value: "", label: "Todos los proveedores" }, ...t.proveedores.map((p) => ({ value: p.id, label: p.nombre }))]} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: movil ? "1fr" : "repeat(auto-fill,minmax(300px,1fr))", gap: 12 }}>
        {lista.map((p) => (
          <MCard key={p.id} onClick={() => setEditar(p)}>
            <div style={{ display: "flex", gap: 12, opacity: p.activo === false ? 0.5 : 1 }}>
              <Imagen path={p.imagen} size={72} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                  <Badge text={p.tipo === "equipo" ? "Equipo" : "Accesorio"} tone={p.tipo === "equipo" ? "Programado" : "Pendiente"} />
                  <span style={{ fontSize: 11, color: C.g500, fontFamily: "monospace" }}>{p.codigo}</span>
                </div>
                <div style={{ fontWeight: 700, color: C.g900, marginTop: 4 }}>{p.nombre}</div>
                <div style={{ fontSize: 12, color: C.g700 }}>{marcaNombre.get(p.marca_id) || "—"}{p.modelo ? ` · ${p.modelo}` : ""}</div>
                <div style={{ fontSize: 11, color: C.g500 }}>{nombresEsp(p.especialidad_ids, t.especialidades)}</div>
                <div style={{ fontSize: 12, marginTop: 4 }}>Público <b>{money(p.precio_publico)}</b> · Privado <b>{money(p.precio_privado)}</b></div>
                <div style={{ fontSize: 11, color: C.g500 }}>{p.tipo === "equipo" ? `${accesoriosDe(p.id)} accesorios compatibles` : `Compatible con ${(p.compatibles || []).length} equipos`}</div>
              </div>
            </div>
          </MCard>
        ))}
      </div>
      {!lista.length && <p style={{ color: C.g500, fontSize: 13 }}>No hay productos con este filtro.</p>}
      {editar && <ProductoModal producto={editar} onClose={() => setEditar(null)} />}
    </Page>
  );
}
