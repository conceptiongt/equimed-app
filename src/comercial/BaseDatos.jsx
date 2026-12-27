import { useState } from "react";
import { C } from "../tecnico/theme.js";
import { useTecnico } from "../tecnico/store.jsx";
import { Page, Btn, Badge, Modal, Field, Input, Select, Table, Td, Card, grid, useIsMobile, MCard } from "../tecnico/ui.jsx";
import { EspecialidadesCheck, MotivoModal, nombresEsp, proveedorEsps, proveedorEnEsp, fmtFechaHora } from "./comun.jsx";
import { uid } from "../tecnico/db.js";

// ================= Especialidades =================
export function Especialidades() {
  const t = useTecnico();
  const [nuevo, setNuevo] = useState("");
  const [editar, setEditar] = useState(null);
  const cuenta = (id) => t.productos.filter((p) => (p.especialidad_ids || []).includes(id)).length;
  const lista = t.especialidades.slice().sort((a, b) => a.nombre.localeCompare(b.nombre));
  const crear = async () => {
    const n = nuevo.trim();
    if (!n) return;
    if (t.especialidades.some((e) => e.nombre.toLowerCase() === n.toLowerCase())) { t.setError(`Ya existe la especialidad ${n}.`); return; }
    await t.guardar("especialidades", { nombre: n, activo: true });
    setNuevo("");
  };
  return (
    <Page title="Especialidades" subtitle="Separan todo en la plataforma: catálogo, proveedores, cotizaciones, importaciones y equipos">
      <Card>
        <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
          <Input placeholder="Nueva especialidad, por ejemplo Neurología" value={nuevo} onChange={(e) => setNuevo(e.target.value)} onKeyDown={(e) => e.key === "Enter" && crear()} />
          <Btn onClick={crear} disabled={!nuevo.trim()}>Crear</Btn>
        </div>
        {lista.map((e) => (
          <div key={e.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 0", borderTop: `1px solid ${C.g100}`, fontSize: 13 }}>
            <span style={{ flex: 1, fontWeight: 600, color: e.activo === false ? C.g500 : C.g900 }}>{e.nombre}</span>
            <span style={{ color: C.g500, fontSize: 12 }}>{cuenta(e.id)} productos</span>
            {e.activo === false && <Badge text="Inactiva" tone="Cancelado" />}
            <Btn small kind="ghost" onClick={() => setEditar({ ...e })}>Editar</Btn>
          </div>
        ))}
      </Card>
      {editar && (
        <Modal title="Editar especialidad" width={420} onClose={() => setEditar(null)}
          footer={<><Btn kind="ghost" onClick={() => setEditar(null)}>Cancelar</Btn><Btn onClick={async () => { await t.guardar("especialidades", editar); setEditar(null); }}>Guardar</Btn></>}>
          <Field label="Nombre"><Input value={editar.nombre} onChange={(e) => setEditar({ ...editar, nombre: e.target.value })} /></Field>
          <div style={{ height: 10 }} />
          <Field label="Estado"><Select value={editar.activo === false ? "no" : "si"} onChange={(e) => setEditar({ ...editar, activo: e.target.value === "si" })} options={[{ value: "si", label: "Activa" }, { value: "no", label: "Inactiva (se oculta en los filtros)" }]} /></Field>
        </Modal>
      )}
    </Page>
  );
}

// ================= Monedas y tipo de cambio =================
export function Monedas() {
  const t = useTecnico();
  const [editar, setEditar] = useState(null);
  const [motivo, setMotivo] = useState(null);
  const [nueva, setNueva] = useState(null);
  const hist = t.tipos_cambio_hist.slice().sort((a, b) => (b.fecha_hora || "").localeCompare(a.fecha_hora || "")).slice(0, 30);
  return (
    <Page title="Monedas y tipo de cambio" subtitle="Cuántos quetzales vale cada moneda. Lo usan las importaciones y el costeador"
      actions={<Btn onClick={() => setNueva({ id: "", nombre: "", simbolo: "", tipo_cambio: "" })}>+ Nueva moneda</Btn>}>
      <div className="eq-split" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 18, alignItems: "start" }}>
        <Card title="Tipo de cambio actual">
          {t.monedas.map((m) => (
            <div key={m.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 0", borderTop: `1px solid ${C.g100}`, fontSize: 13, flexWrap: "wrap" }}>
              <b style={{ width: 44 }}>{m.id}</b>
              <span style={{ flex: 1, color: C.g700 }}>{m.nombre}</span>
              <span style={{ fontWeight: 700 }}>{m.id === "GTQ" ? "Q 1.00" : `Q ${Number(m.tipo_cambio).toFixed(4)}`}</span>
              {m.id !== "GTQ" && <Btn small kind="ghost" onClick={() => setEditar({ moneda: m, tasa: m.tipo_cambio })}>Cambiar</Btn>}
            </div>
          ))}
          <p style={{ fontSize: 11, color: C.g500, marginBottom: 0 }}>Los valores de prueba no son el tipo de cambio real: actualízalos antes de cotizar.</p>
        </Card>
        <Card title="Historial de cambios">
          {!hist.length && <p style={{ margin: 0, fontSize: 13, color: C.g500 }}>Todavía no hay cambios.</p>}
          {hist.map((h) => (
            <div key={h.id} style={{ padding: "8px 0", borderTop: `1px solid ${C.g100}`, fontSize: 12 }}>
              <div><b>{h.moneda}</b>: Q {Number(h.antes).toFixed(4)} → <b>Q {Number(h.despues).toFixed(4)}</b></div>
              <div style={{ color: C.g500 }}>{fmtFechaHora(h.fecha_hora)}{h.usuario ? ` · ${h.usuario}` : ""}</div>
              <div style={{ color: C.g700 }}>{h.motivo}</div>
            </div>
          ))}
        </Card>
      </div>
      {editar && !motivo && (
        <Modal title={`Tipo de cambio ${editar.moneda.id}`} width={400} onClose={() => setEditar(null)}
          footer={<><Btn kind="ghost" onClick={() => setEditar(null)}>Cancelar</Btn><Btn disabled={!(Number(editar.tasa) > 0)} onClick={() => setMotivo(true)}>Continuar</Btn></>}>
          <Field label={`Quetzales por 1 ${editar.moneda.id}`}><Input type="number" step="0.0001" value={editar.tasa} onChange={(e) => setEditar({ ...editar, tasa: e.target.value })} /></Field>
        </Modal>
      )}
      {editar && motivo && (
        <MotivoModal titulo="Motivo del cambio de tipo de cambio" resumen={`${editar.moneda.id}: Q ${Number(editar.moneda.tipo_cambio).toFixed(4)} → Q ${Number(editar.tasa).toFixed(4)}`}
          onClose={() => { setMotivo(null); setEditar(null); }} onConfirm={(m) => t.cambiarTipoCambio(editar.moneda, editar.tasa, m, t.usuario)} />
      )}
      {nueva && (
        <Modal title="Nueva moneda" width={420} onClose={() => setNueva(null)}
          footer={<><Btn kind="ghost" onClick={() => setNueva(null)}>Cancelar</Btn>
            <Btn disabled={!/^[A-Z]{3}$/.test(nueva.id) || !(Number(nueva.tipo_cambio) > 0) || t.monedas.some((m) => m.id === nueva.id)}
              onClick={async () => { await t.guardar("monedas", { ...nueva, tipo_cambio: Number(nueva.tipo_cambio), actualizado: new Date().toISOString() }); setNueva(null); }}>Guardar</Btn></>}>
          <div className="eq-grid" style={grid(2)}>
            <Field label="Código (3 letras)"><Input value={nueva.id} maxLength={3} onChange={(e) => setNueva({ ...nueva, id: e.target.value.toUpperCase() })} placeholder="MXN" /></Field>
            <Field label="Símbolo"><Input value={nueva.simbolo} onChange={(e) => setNueva({ ...nueva, simbolo: e.target.value })} /></Field>
            <Field label="Nombre" span={2}><Input value={nueva.nombre} onChange={(e) => setNueva({ ...nueva, nombre: e.target.value })} /></Field>
            <Field label="Quetzales por 1 unidad" span={2}><Input type="number" step="0.0001" value={nueva.tipo_cambio} onChange={(e) => setNueva({ ...nueva, tipo_cambio: e.target.value })} /></Field>
          </div>
        </Modal>
      )}
    </Page>
  );
}

// ================= Proveedores y marcas =================
function ProveedorModal({ proveedor, onClose }) {
  const t = useTecnico();
  const [f, setF] = useState({ nombre: "", pais: "", moneda: "USD", contacto: "", correo: "", telefono: "", notas: "", activo: true, marcas: [], ...proveedor });
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const setMarca = (i, k, v) => set("marcas", f.marcas.map((m, j) => (j === i ? { ...m, [k]: v } : m)));
  return (
    <Modal title={f.id ? f.nombre : "Nuevo proveedor"} width={720} onClose={onClose}
      footer={<><Btn kind="ghost" onClick={onClose}>Cancelar</Btn><Btn disabled={!f.nombre.trim()} onClick={async () => { await t.guardar("proveedores", { ...f, marcas: f.marcas.filter((m) => m.nombre.trim()) }); onClose(); }}>Guardar</Btn></>}>
      <div className="eq-grid" style={grid(3)}>
        <Field label="Proveedor / empresa" span={2}><Input value={f.nombre} onChange={(e) => set("nombre", e.target.value)} /></Field>
        <Field label="País de origen"><Input value={f.pais} onChange={(e) => set("pais", e.target.value)} placeholder="Japón" /></Field>
        <Field label="Moneda con que se le compra"><Select value={f.moneda} onChange={(e) => set("moneda", e.target.value)} options={t.monedas.map((m) => ({ value: m.id, label: `${m.id} · ${m.nombre}` }))} /></Field>
        <Field label="Contacto"><Input value={f.contacto} onChange={(e) => set("contacto", e.target.value)} /></Field>
        <Field label="Teléfono"><Input value={f.telefono} onChange={(e) => set("telefono", e.target.value)} /></Field>
        <Field label="Correo" span={2}><Input type="email" value={f.correo} onChange={(e) => set("correo", e.target.value)} /></Field>
        <Field label="Estado"><Select value={f.activo === false ? "no" : "si"} onChange={(e) => set("activo", e.target.value === "si")} options={[{ value: "si", label: "Activo" }, { value: "no", label: "Inactivo" }]} /></Field>
        <Field label="Condiciones / notas" span={3}><Input value={f.notas || ""} onChange={(e) => set("notas", e.target.value)} placeholder="Incoterm, plazo de entrega, forma de pago…" /></Field>
      </div>
      <div style={{ marginTop: 18, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h4 style={{ margin: 0, fontSize: 14, color: C.g900 }}>Marcas y especialidades que maneja</h4>
        <Btn small onClick={() => set("marcas", [...f.marcas, { id: uid(), nombre: "", especialidad_ids: [] }])}>+ Marca</Btn>
      </div>
      {!f.marcas.length && <p style={{ fontSize: 13, color: C.g500 }}>Agrega al menos una marca y marca sus especialidades.</p>}
      {f.marcas.map((m, i) => (
        <div key={m.id} style={{ border: `1px solid ${C.g200}`, borderRadius: 10, padding: 12, marginTop: 10 }}>
          <Field label="Marca"><Input value={m.nombre} onChange={(e) => setMarca(i, "nombre", e.target.value)} placeholder="Nombre de la marca" /></Field>
          <div style={{ marginTop: 8 }}><EspecialidadesCheck value={m.especialidad_ids} onChange={(v) => setMarca(i, "especialidad_ids", v)} /></div>
        </div>
      ))}
    </Modal>
  );
}

export function Proveedores() {
  const t = useTecnico();
  const movil = useIsMobile();
  const [editar, setEditar] = useState(null);
  const lista = t.proveedores.filter((p) => proveedorEnEsp(p, t.especialidad)).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const productos = (id) => t.productos.filter((p) => p.proveedor_id === id).length;
  return (
    <Page title="Proveedores y marcas" subtitle={t.especialidad ? `Filtrado: ${nombresEsp([t.especialidad], t.especialidades)}` : "Cada proveedor con su país, moneda, marcas y especialidades"}
      actions={<Btn onClick={() => setEditar({})}>+ Nuevo proveedor</Btn>}>
      {movil ? lista.map((p) => (
        <MCard key={p.id} onClick={() => setEditar(p)}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><b>{p.nombre}</b><span style={{ fontSize: 12, color: C.g500 }}>{p.moneda}</span></div>
          <div style={{ color: C.g700 }}>{p.pais || "—"} · {(p.marcas || []).map((m) => m.nombre).join(", ") || "Sin marcas"}</div>
          <div style={{ fontSize: 12, color: C.g500 }}>{nombresEsp(proveedorEsps(p), t.especialidades) || "Sin especialidades"}</div>
        </MCard>
      )) : (
        <Table head={["Proveedor", "País", "Moneda", "Marcas", "Especialidades", "Productos"]} empty={lista.length ? null : "No hay proveedores con este filtro."}>
          {lista.map((p) => (
            <tr key={p.id} onClick={() => setEditar(p)} style={{ cursor: "pointer", opacity: p.activo === false ? 0.5 : 1 }}>
              <Td><b>{p.nombre}</b><div style={{ fontSize: 11, color: C.g500 }}>{p.contacto}</div></Td>
              <Td>{p.pais || "—"}</Td>
              <Td>{p.moneda}</Td>
              <Td>{(p.marcas || []).map((m) => m.nombre).join(", ") || "—"}</Td>
              <Td style={{ fontSize: 12 }}>{nombresEsp(proveedorEsps(p), t.especialidades) || "—"}</Td>
              <Td>{productos(p.id)}</Td>
            </tr>
          ))}
        </Table>
      )}
      {editar && <ProveedorModal proveedor={editar} onClose={() => setEditar(null)} />}
    </Page>
  );
}

// ================= Clientes =================
export function Clientes() {
  const t = useTecnico();
  const movil = useIsMobile();
  const [editar, setEditar] = useState(null);
  const [q, setQ] = useState("");
  const lista = t.clientes.filter((c) => !q || `${c.nombre} ${c.ciudad} ${c.contacto}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.nombre.localeCompare(b.nombre));
  return (
    <Page title="Clientes" subtitle="Hospitales, clínicas y médicos" actions={<Btn onClick={() => setEditar({ categoria: "Privado" })}>+ Nuevo cliente</Btn>}>
      <div style={{ marginBottom: 12 }}><Input placeholder="Buscar cliente" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {movil ? lista.map((c) => (
        <MCard key={c.id} onClick={() => setEditar(c)}><b>{c.nombre}</b><div style={{ color: C.g700 }}>{c.categoria} · {c.ciudad}</div><div style={{ fontSize: 12, color: C.g500 }}>{c.telefono} {c.contacto}</div></MCard>
      )) : (
        <Table head={["Cliente", "Categoría", "Ciudad", "Teléfono", "Contacto"]}>
          {lista.map((c) => (
            <tr key={c.id} onClick={() => setEditar(c)} style={{ cursor: "pointer" }}>
              <Td><b>{c.nombre}</b><div style={{ fontSize: 11, color: C.g500 }}>{c.direccion}</div></Td><Td>{c.categoria}</Td><Td>{c.ciudad}</Td><Td>{c.telefono}</Td><Td>{c.contacto}</Td>
            </tr>
          ))}
        </Table>
      )}
      {editar && (
        <Modal title={editar.id ? editar.nombre : "Nuevo cliente"} width={600} onClose={() => setEditar(null)}
          footer={<><Btn kind="ghost" onClick={() => setEditar(null)}>Cancelar</Btn><Btn disabled={!editar.nombre?.trim()} onClick={async () => { await t.guardar("clientes", { activo: true, ...editar }); setEditar(null); }}>Guardar</Btn></>}>
          <div className="eq-grid" style={grid(2)}>
            <Field label="Nombre" span={2}><Input value={editar.nombre || ""} onChange={(e) => setEditar({ ...editar, nombre: e.target.value })} /></Field>
            <Field label="Categoría"><Select value={editar.categoria} onChange={(e) => setEditar({ ...editar, categoria: e.target.value })} options={["Privado", "Público"]} /></Field>
            <Field label="Ciudad"><Input value={editar.ciudad || ""} onChange={(e) => setEditar({ ...editar, ciudad: e.target.value })} /></Field>
            <Field label="Dirección" span={2}><Input value={editar.direccion || ""} onChange={(e) => setEditar({ ...editar, direccion: e.target.value })} /></Field>
            <Field label="Teléfono"><Input value={editar.telefono || ""} onChange={(e) => setEditar({ ...editar, telefono: e.target.value })} /></Field>
            <Field label="Correo"><Input value={editar.correo || ""} onChange={(e) => setEditar({ ...editar, correo: e.target.value })} /></Field>
            <Field label="Contacto" span={2}><Input value={editar.contacto || ""} onChange={(e) => setEditar({ ...editar, contacto: e.target.value })} /></Field>
          </div>
        </Modal>
      )}
    </Page>
  );
}
