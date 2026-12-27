import { useState } from "react";
import { C } from "../tecnico/theme.js";
import { useTecnico } from "../tecnico/store.jsx";
import { Page, Btn, Modal, Field, Input, Select, Card, Table, Td, grid, useIsMobile, MCard } from "../tecnico/ui.jsx";
import { enEspecialidad, nombresEsp, Imagen, MotivoModal, fmtFechaHora } from "./comun.jsx";
import { costeoProducto, money, PARAM_DEF } from "./costeo.js";
import { Historial } from "./Catalogo.jsx";

const pct = (x) => (x === null || x === undefined || !isFinite(x) ? "—" : `${(x * 100).toFixed(1)} %`);

function CambiarModal({ producto, param, onClose }) {
  const t = useTecnico();
  const c = costeoProducto(producto, t.monedas, param);
  const [f, setF] = useState({ costo: producto.costo || 0, moneda: producto.moneda || "USD", precio_publico: producto.precio_publico || 0, precio_privado: producto.precio_privado || 0 });
  const [motivo, setMotivo] = useState(false);
  const nuevo = costeoProducto({ ...producto, ...f }, t.monedas, param);
  const r2 = (n) => Math.round(n * 100) / 100;
  if (motivo) return (
    <MotivoModal titulo={`Motivo · ${producto.nombre}`} onClose={onClose}
      resumen={[["costo", "Costo", producto.moneda], ["precio_publico", "Precio público", "GTQ"], ["precio_privado", "Precio privado", "GTQ"]]
        .filter(([k]) => Number(producto[k] || 0) !== Number(f[k] || 0)).map(([k, n, m]) => `${n}: ${money(producto[k], m)} → ${money(f[k], k === "costo" ? f.moneda : m)}`).join("\n")}
      onConfirm={(m) => t.cambiarCostos([{ producto, nuevo: { costo: Number(f.costo) || 0, moneda: f.moneda, precio_publico: Number(f.precio_publico) || 0, precio_privado: Number(f.precio_privado) || 0 } }], m, t.usuario)} />
  );
  const cambio = ["costo", "precio_publico", "precio_privado"].some((k) => Number(producto[k] || 0) !== Number(f[k] || 0)) || f.moneda !== producto.moneda;
  return (
    <Modal title={producto.nombre} width={640} onClose={onClose}
      footer={<><Btn kind="ghost" onClick={onClose}>Cancelar</Btn><Btn disabled={!cambio} onClick={() => setMotivo(true)}>Continuar</Btn></>}>
      <div className="eq-grid" style={grid(2)}>
        <Field label="Costo del proveedor"><Input type="number" step="0.01" value={f.costo} onChange={(e) => setF({ ...f, costo: e.target.value })} /></Field>
        <Field label="Moneda"><Select value={f.moneda} onChange={(e) => setF({ ...f, moneda: e.target.value })} options={t.monedas.map((m) => m.id)} /></Field>
        <Field label="Precio público (Q)">
          <Input type="number" step="0.01" value={f.precio_publico} onChange={(e) => setF({ ...f, precio_publico: e.target.value })} />
          <button type="button" onClick={() => setF({ ...f, precio_publico: r2(nuevo.sugeridoPublico) })} style={{ border: "none", background: "none", color: C.primary, fontSize: 11, cursor: "pointer", padding: 0 }}>Usar sugerido {money(nuevo.sugeridoPublico)}</button>
        </Field>
        <Field label="Precio privado (Q)">
          <Input type="number" step="0.01" value={f.precio_privado} onChange={(e) => setF({ ...f, precio_privado: e.target.value })} />
          <button type="button" onClick={() => setF({ ...f, precio_privado: r2(nuevo.sugeridoPrivado) })} style={{ border: "none", background: "none", color: C.primary, fontSize: 11, cursor: "pointer", padding: 0 }}>Usar sugerido {money(nuevo.sugeridoPrivado)}</button>
        </Field>
      </div>
      <div style={{ fontSize: 12, color: C.g700, marginTop: 12, lineHeight: 1.7 }}>
        Costo puesto hoy: <b>{money(c.puesto)}</b> → con el cambio: <b>{money(nuevo.puesto)}</b><br />
        Margen público: {pct(c.margenPublico)} → <b>{pct(nuevo.margenPublico)}</b> · Margen privado: {pct(c.margenPrivado)} → <b>{pct(nuevo.margenPrivado)}</b>
      </div>
      <Card title="Historial" style={{ marginTop: 14 }} pad={12}><Historial productoId={producto.id} /></Card>
    </Modal>
  );
}

function AjusteMasivo({ productos, onClose }) {
  const t = useTecnico();
  const [porc, setPorc] = useState(5);
  const [campo, setCampo] = useState("costo");
  const [motivo, setMotivo] = useState(false);
  const nombres = { costo: "costo del proveedor", precio_publico: "precio público", precio_privado: "precio privado" };
  if (motivo) return (
    <MotivoModal titulo="Motivo del ajuste" onClose={onClose}
      resumen={`${porc > 0 ? "Subir" : "Bajar"} ${Math.abs(porc)} % el ${nombres[campo]} de ${productos.length} productos.`}
      onConfirm={(m) => t.cambiarCostos(productos.map((p) => ({ producto: p, nuevo: { [campo]: Math.round(Number(p[campo] || 0) * (1 + porc / 100) * 100) / 100 } })), m, t.usuario)} />
  );
  return (
    <Modal title="Ajustar varios productos" width={460} onClose={onClose}
      footer={<><Btn kind="ghost" onClick={onClose}>Cancelar</Btn><Btn disabled={!porc || !productos.length} onClick={() => setMotivo(true)}>Continuar</Btn></>}>
      <p style={{ fontSize: 13, color: C.g700, marginTop: 0 }}>Se aplica a los {productos.length} productos que ves con los filtros actuales.</p>
      <div className="eq-grid" style={grid(2)}>
        <Field label="Qué cambia"><Select value={campo} onChange={(e) => setCampo(e.target.value)} options={[{ value: "costo", label: "Costo" }, { value: "precio_publico", label: "Precio público" }, { value: "precio_privado", label: "Precio privado" }]} /></Field>
        <Field label="Porcentaje (negativo baja)"><Input type="number" step="0.1" value={porc} onChange={(e) => setPorc(Number(e.target.value) || 0)} /></Field>
      </div>
    </Modal>
  );
}

export default function Costeador() {
  const t = useTecnico();
  const movil = useIsMobile();
  const guardado = t.ajustes.find((a) => a.id === "costeo") || { id: "costeo", ...PARAM_DEF };
  const [param, setParam] = useState(guardado);
  const [prov, setProv] = useState("");
  const [tipo, setTipo] = useState("todos");
  const [q, setQ] = useState("");
  const [cambiar, setCambiar] = useState(null);
  const [masivo, setMasivo] = useState(false);
  const cambiado = JSON.stringify(param) !== JSON.stringify(guardado);
  const lista = t.productos.filter((p) => p.activo !== false && enEspecialidad(p, t.especialidad) && (!prov || p.proveedor_id === prov) && (tipo === "todos" || p.tipo === tipo)
    && (!q || `${p.codigo} ${p.nombre}`.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const recientes = t.costos_historial.slice().sort((a, b) => (b.fecha_hora || "").localeCompare(a.fecha_hora || "")).slice(0, 15);
  const pNombre = (id) => t.productos.find((p) => p.id === id)?.nombre || "—";

  return (
    <Page title="Costeador" subtitle={t.especialidad ? `Especialidad: ${nombresEsp([t.especialidad], t.especialidades)}` : "Costo puesto en Guatemala, margen y precio sugerido"}
      actions={<Btn kind="ghost" onClick={() => setMasivo(true)}>Ajustar varios</Btn>}>
      <Card title="Parámetros de costeo (provisionales)" right={cambiado && <Btn small onClick={() => t.guardar("ajustes", { ...param, id: "costeo" })}>Guardar parámetros</Btn>}>
        <div className="eq-grid" style={grid(movil ? 2 : 7)}>
          {[["flete_pct", "Flete %"], ["seguro_pct", "Seguro %"], ["dai_pct", "DAI %"], ["aduana_pct", "Aduana %"], ["otros_pct", "Otros %"], ["margen_publico_pct", "Margen público %"], ["margen_privado_pct", "Margen privado %"]].map(([k, l]) => (
            <Field key={k} label={l}><Input type="number" step="0.1" value={param[k]} onChange={(e) => setParam({ ...param, [k]: Number(e.target.value) || 0 })} /></Field>
          ))}
        </div>
        <p style={{ fontSize: 11, color: C.g500, marginBottom: 0 }}>Costo puesto = costo × tipo de cambio × (1 + flete + seguro + DAI + aduana + otros). Precio sugerido = costo puesto × (1 + margen). Es una base mientras definen la estructura final.</p>
      </Card>

      <div className="eq-grid" style={{ ...grid(3), margin: "14px 0" }}>
        <Input placeholder="Buscar producto" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select value={prov} onChange={(e) => setProv(e.target.value)} options={[{ value: "", label: "Todos los proveedores" }, ...t.proveedores.map((p) => ({ value: p.id, label: p.nombre }))]} />
        <Select value={tipo} onChange={(e) => setTipo(e.target.value)} options={[{ value: "todos", label: "Equipos y accesorios" }, { value: "equipo", label: "Solo equipos" }, { value: "accesorio", label: "Solo accesorios" }]} />
      </div>

      {movil ? lista.map((p) => {
        const c = costeoProducto(p, t.monedas, param);
        return (
          <MCard key={p.id} onClick={() => setCambiar(p)} accent={c.margenPrivado !== null && c.margenPrivado < 0.1 ? C.danger : undefined}>
            <div style={{ display: "flex", gap: 10 }}>
              <Imagen path={p.imagen} size={48} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <b>{p.nombre}</b>
                <div style={{ fontSize: 12, color: C.g700 }}>Costo {money(p.costo, p.moneda)} · puesto <b>{money(c.puesto)}</b>{p.ultimo_costo_puesto ? ` · real ${money(p.ultimo_costo_puesto)}` : ""}</div>
                <div style={{ fontSize: 12, color: C.g700 }}>Público {money(p.precio_publico)} ({pct(c.margenPublico)}) · Privado {money(p.precio_privado)} ({pct(c.margenPrivado)})</div>
              </div>
            </div>
          </MCard>
        );
      }) : (
        <Table head={["Producto", "Costo", "Costo en Q", "Puesto en GT", "Público", "Margen", "Sugerido", "Privado", "Margen", "Sugerido"]} empty={lista.length ? null : "No hay productos con este filtro."}>
          {lista.map((p) => {
            const c = costeoProducto(p, t.monedas, param);
            const bajo = (m) => (m !== null && m < 0.1 ? { color: C.danger, fontWeight: 700 } : {});
            return (
              <tr key={p.id} onClick={() => setCambiar(p)} style={{ cursor: "pointer" }}>
                <Td><div style={{ display: "flex", gap: 8, alignItems: "center" }}><Imagen path={p.imagen} size={32} radius={4} /><span><b>{p.nombre}</b><div style={{ fontSize: 11, color: C.g500 }}>{p.codigo}</div></span></div></Td>
                <Td style={{ whiteSpace: "nowrap" }}>{money(p.costo, p.moneda)}<div style={{ fontSize: 11, color: C.g500 }}>TC {c.tc}</div></Td>
                <Td>{money(c.base)}</Td>
                <Td style={{ fontWeight: 600 }}>{money(c.puesto)}{p.ultimo_costo_puesto ? <div style={{ fontSize: 11, color: C.g500, fontWeight: 400 }}>Real {money(p.ultimo_costo_puesto)} ({p.ultima_importacion})</div> : null}</Td>
                <Td>{money(p.precio_publico)}</Td><Td style={bajo(c.margenPublico)}>{pct(c.margenPublico)}</Td><Td style={{ color: C.g500 }}>{money(c.sugeridoPublico)}</Td>
                <Td>{money(p.precio_privado)}</Td><Td style={bajo(c.margenPrivado)}>{pct(c.margenPrivado)}</Td><Td style={{ color: C.g500 }}>{money(c.sugeridoPrivado)}</Td>
              </tr>
            );
          })}
        </Table>
      )}

      <Card title="Últimos cambios de costo y precio" style={{ marginTop: 18 }}>
        {!recientes.length && <p style={{ margin: 0, fontSize: 13, color: C.g500 }}>Todavía no hay cambios. Cada cambio pide motivo y queda aquí con fecha y hora.</p>}
        {recientes.map((h) => (
          <div key={h.id} style={{ display: "flex", gap: 10, flexWrap: "wrap", padding: "8px 0", borderTop: `1px solid ${C.g100}`, fontSize: 12 }}>
            <span style={{ width: 150, color: C.g500 }}>{fmtFechaHora(h.fecha_hora)}</span>
            <span style={{ flex: 1, minWidth: 200 }}><b>{pNombre(h.producto_id)}</b> · {h.campo === "costo" ? "costo" : h.campo === "precio_publico" ? "precio público" : "precio privado"}: {money(h.antes, h.moneda)} → <b>{money(h.despues, h.moneda)}</b><br /><span style={{ color: C.g700 }}>{h.motivo}</span>{h.usuario ? <span style={{ color: C.g500 }}> · {h.usuario}</span> : null}</span>
          </div>
        ))}
      </Card>
      {cambiar && <CambiarModal producto={cambiar} param={param} onClose={() => setCambiar(null)} />}
      {masivo && <AjusteMasivo productos={lista} onClose={() => setMasivo(false)} />}
    </Page>
  );
}
