import { useMemo, useState } from "react";
import { C } from "../tecnico/theme.js";
import { useTecnico } from "../tecnico/store.jsx";
import { Page, Btn, Badge, Field, Input, Select, Textarea, Card, Table, Td, grid, useIsMobile, MCard } from "../tecnico/ui.jsx";
import { proveedorEnEsp, proveedorEsps, nombresEsp, enEspecialidad, Imagen, MotivoModal } from "./comun.jsx";
import { costeoImportacion, money, tasa } from "./costeo.js";
import { hoy, fmtFecha } from "../tecnico/logic.js";
import { uid } from "../tecnico/db.js";

const ESTADOS = ["Cotizando", "Pedido", "En tránsito", "En aduana", "Recibido"];

function siguiente(imps) {
  const y = new Date().getFullYear();
  const n = imps.map((c) => (c.correlativo || "").match(new RegExp(`^IMP-${y}-(\\d+)$`))).filter(Boolean).map((m) => Number(m[1]));
  return `IMP-${y}-${String((n.length ? Math.max(...n) : 0) + 1).padStart(3, "0")}`;
}

function EditorImp({ imp, onClose }) {
  const t = useTecnico();
  const movil = useIsMobile();
  const [f, setF] = useState(() => imp.id ? imp : {
    correlativo: siguiente(t.importaciones), fecha: hoy(), estado: "Cotizando", proveedor_id: "", pais_origen: "", moneda: "USD",
    tipo_cambio: tasa(t.monedas, "USD"), especialidad_id: t.especialidad || "", referencia: "", notas: "", items: [],
    gastos: { flete: 0, seguro: 0, dai_pct: 0, aduana: 0, transporte_local: 0, otros: 0 }, costos_aplicados: false, demo: false,
  });
  const [buscar, setBuscar] = useState("");
  const [aplicar, setAplicar] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const setG = (k, v) => setF((x) => ({ ...x, gastos: { ...x.gastos, [k]: Number(v) || 0 } }));
  const prov = t.proveedores.find((p) => p.id === f.proveedor_id);
  const r = costeoImportacion(f);
  const prodById = useMemo(() => new Map(t.productos.map((p) => [p.id, p])), [t.productos]);

  const elegirProveedor = (id) => {
    const p = t.proveedores.find((x) => x.id === id);
    setF((x) => ({ ...x, proveedor_id: id, pais_origen: p?.pais || x.pais_origen, moneda: p?.moneda || x.moneda, tipo_cambio: tasa(t.monedas, p?.moneda || x.moneda) }));
  };
  // Solo productos de ese proveedor (y de la especialidad elegida)
  const disponibles = t.productos.filter((p) => p.activo !== false && (!f.proveedor_id || p.proveedor_id === f.proveedor_id) && enEspecialidad(p, f.especialidad_id)
    && !f.items.some((it) => it.producto_id === p.id) && (!buscar || `${p.codigo} ${p.nombre}`.toLowerCase().includes(buscar.toLowerCase())));
  const guardar = async () => { const s = await t.guardar("importaciones", { ...f, total_gtq: r.totalGTQ }); setF(s); return s; };

  const resumenAplicar = r.lineas.map((l) => {
    const p = prodById.get(l.producto_id);
    return `${p?.nombre || l.nombre}: costo ${money(p?.costo, p?.moneda)} → ${money(l.costo_unit, f.moneda)} · puesto en Guatemala ${money(l.unitPuesto)}`;
  }).join("\n");

  return (
    <Page title={imp.id ? `Importación ${f.correlativo}` : "Nueva importación"} subtitle="Pedido al proveedor con su costo puesto en Guatemala"
      actions={<><Btn kind="ghost" onClick={onClose}>Volver</Btn><Btn onClick={async () => { await guardar(); onClose(); }}>Guardar</Btn></>}>
      <Card title="Datos del pedido">
        <div className="eq-grid" style={grid(4)}>
          <Field label="Número"><Input value={f.correlativo} readOnly style={{ background: C.g100, fontFamily: "monospace" }} /></Field>
          <Field label="Fecha"><Input type="date" value={f.fecha} onChange={(e) => set("fecha", e.target.value)} /></Field>
          <Field label="Estado"><Select value={f.estado} onChange={(e) => set("estado", e.target.value)} options={ESTADOS} /></Field>
          <Field label="Especialidad"><Select value={f.especialidad_id} onChange={(e) => set("especialidad_id", e.target.value)} options={[{ value: "", label: "Todas" }, ...t.especialidades.filter((e) => e.activo !== false).map((e) => ({ value: e.id, label: e.nombre }))]} /></Field>
          <Field label="Proveedor" span={2}><Select value={f.proveedor_id} onChange={(e) => elegirProveedor(e.target.value)} options={[{ value: "", label: "Elige…" }, ...t.proveedores.filter((p) => p.activo !== false && proveedorEnEsp(p, f.especialidad_id)).map((p) => ({ value: p.id, label: `${p.nombre} · ${p.pais}` }))]} /></Field>
          <Field label="País de origen"><Input value={f.pais_origen} onChange={(e) => set("pais_origen", e.target.value)} /></Field>
          <Field label="Referencia / factura"><Input value={f.referencia} onChange={(e) => set("referencia", e.target.value)} /></Field>
          <Field label="Moneda"><Select value={f.moneda} onChange={(e) => { set("moneda", e.target.value); set("tipo_cambio", tasa(t.monedas, e.target.value)); }} options={t.monedas.map((m) => m.id)} /></Field>
          <Field label={`Tipo de cambio de esta importación (Q por 1 ${f.moneda})`}><Input type="number" step="0.0001" value={f.tipo_cambio} onChange={(e) => set("tipo_cambio", e.target.value)} /></Field>
          <Field label="Marcas del proveedor" span={2}><div style={{ fontSize: 12, padding: "8px 0", color: C.g700 }}>{prov ? `${(prov.marcas || []).map((m) => m.nombre).join(", ")} · ${nombresEsp(proveedorEsps(prov), t.especialidades)}` : "—"}</div></Field>
        </div>
        <p style={{ fontSize: 11, color: C.g500, marginBottom: 0 }}>El tipo de cambio sale del registro de monedas ({money(tasa(t.monedas, f.moneda))}); aquí puedes poner el que te dio el banco para esta compra sin cambiar el registro.</p>
      </Card>

      <Card title={`Productos (${f.items.length})`} style={{ marginTop: 14 }}>
        <Input placeholder={f.proveedor_id ? "Buscar producto de este proveedor para agregar" : "Elige primero el proveedor"} value={buscar} onChange={(e) => setBuscar(e.target.value)} disabled={!f.proveedor_id} />
        {buscar && (
          <div style={{ maxHeight: 200, overflowY: "auto", border: `1px solid ${C.g200}`, borderRadius: 8, marginTop: 6 }}>
            {disponibles.map((p) => (
              <div key={p.id} onClick={() => { set("items", [...f.items, { key: uid(), producto_id: p.id, nombre: p.nombre, codigo: p.codigo, cantidad: 1, costo_unit: Number(p.costo) || 0 }]); setBuscar(""); }}
                style={{ display: "flex", gap: 8, alignItems: "center", padding: 8, cursor: "pointer", borderBottom: `1px solid ${C.g100}`, fontSize: 13 }}>
                <Imagen path={p.imagen} size={32} radius={4} /><span style={{ flex: 1 }}>{p.codigo} · {p.nombre}</span><span style={{ color: C.g500 }}>{money(p.costo, p.moneda)}</span>
              </div>
            ))}
            {!disponibles.length && <div style={{ padding: 8, fontSize: 12, color: C.g500 }}>Nada que coincida.</div>}
          </div>
        )}
        <div style={{ marginTop: 10 }}>
          {r.lineas.map((l) => (
            <div key={l.key} className="eq-grid" style={{ ...grid(movil ? 2 : 6), alignItems: "end", padding: "10px 0", borderTop: `1px solid ${C.g100}` }}>
              <div style={{ gridColumn: movil ? "span 2" : "span 2", fontSize: 13 }}><b>{l.nombre}</b><div style={{ fontSize: 11, color: C.g500 }}>{l.codigo}</div></div>
              <Field label="Cantidad"><Input type="number" min="1" value={l.cantidad} onChange={(e) => set("items", f.items.map((x) => (x.key === l.key ? { ...x, cantidad: Math.max(1, parseInt(e.target.value) || 1) } : x)))} /></Field>
              <Field label={`Costo unitario (${f.moneda})`}><Input type="number" step="0.01" value={l.costo_unit} onChange={(e) => set("items", f.items.map((x) => (x.key === l.key ? { ...x, costo_unit: Number(e.target.value) || 0 } : x)))} /></Field>
              <Field label="Puesto en GT (c/u)"><div style={{ padding: "8px 0", fontWeight: 700 }}>{money(l.unitPuesto)}</div></Field>
              <div style={{ textAlign: "right" }}><Btn small kind="danger" onClick={() => set("items", f.items.filter((x) => x.key !== l.key))}>Quitar</Btn></div>
            </div>
          ))}
        </div>
      </Card>

      <div className="eq-split" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 14, marginTop: 14, alignItems: "start" }}>
        <Card title="Gastos de la importación">
          <div className="eq-grid" style={grid(2)}>
            <Field label={`Flete (${f.moneda})`}><Input type="number" step="0.01" value={f.gastos.flete} onChange={(e) => setG("flete", e.target.value)} /></Field>
            <Field label={`Seguro (${f.moneda})`}><Input type="number" step="0.01" value={f.gastos.seguro} onChange={(e) => setG("seguro", e.target.value)} /></Field>
            <Field label="DAI / arancel (%)"><Input type="number" step="0.01" value={f.gastos.dai_pct} onChange={(e) => setG("dai_pct", e.target.value)} /></Field>
            <Field label="Agente aduanal y almacenaje (Q)"><Input type="number" step="0.01" value={f.gastos.aduana} onChange={(e) => setG("aduana", e.target.value)} /></Field>
            <Field label="Transporte local (Q)"><Input type="number" step="0.01" value={f.gastos.transporte_local} onChange={(e) => setG("transporte_local", e.target.value)} /></Field>
            <Field label="Otros gastos (Q)"><Input type="number" step="0.01" value={f.gastos.otros} onChange={(e) => setG("otros", e.target.value)} /></Field>
          </div>
          <div style={{ marginTop: 10 }}><Field label="Notas"><Textarea value={f.notas} onChange={(e) => set("notas", e.target.value)} /></Field></div>
        </Card>
        <Card title="Costo total">
          {[["Valor de la mercadería", `${money(r.valorMoneda, f.moneda)} = ${money(r.valorGTQ)}`], ["Flete y seguro", money(r.fleteSeguroGTQ)], ["Valor CIF", money(r.cif)], ["DAI", money(r.dai)], ["Gastos locales", money(r.localesGTQ)]].map(([k, v]) => (
            <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "5px 0", fontSize: 13, borderBottom: `1px solid ${C.g100}` }}><span style={{ color: C.g700 }}>{k}</span><span>{v}</span></div>
          ))}
          <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", fontSize: 16 }}><b>Total puesto en Guatemala</b><b style={{ color: C.primary }}>{money(r.totalGTQ)}</b></div>
          <div style={{ fontSize: 12, color: C.g500 }}>Factor de importación: {r.factor ? r.factor.toFixed(3) : "—"} (cada Q 1 de mercadería termina costando Q {r.factor ? r.factor.toFixed(2) : "—"})</div>
          <div style={{ marginTop: 12 }}>
            <Btn kind="accent" disabled={!f.items.length} onClick={() => setAplicar(true)}>Actualizar el costo de estos productos</Btn>
            {f.costos_aplicados && <div style={{ fontSize: 11, color: C.success, marginTop: 4 }}>Costos ya aplicados al catálogo el {fmtFecha(f.costos_aplicados_fecha)}.</div>}
          </div>
        </Card>
      </div>
      {aplicar && (
        <MotivoModal titulo="Actualizar costos desde esta importación" resumen={resumenAplicar}
          onClose={() => setAplicar(false)}
          onConfirm={async (motivo) => {
            const cambios = r.lineas.map((l) => ({ producto: prodById.get(l.producto_id), nuevo: { costo: Number(l.costo_unit) || 0, moneda: f.moneda },
              extra: { ultimo_costo_puesto: Math.round(l.unitPuesto * 100) / 100, ultima_importacion: f.correlativo, ultima_importacion_fecha: f.fecha } })).filter((c) => c.producto);
            await t.cambiarCostos(cambios, `${f.correlativo}: ${motivo}`, t.usuario);
            const saved = await t.guardar("importaciones", { ...f, costos_aplicados: true, costos_aplicados_fecha: hoy(), total_gtq: r.totalGTQ });
            setF(saved);
          }} />
      )}
    </Page>
  );
}

export default function Importaciones() {
  const t = useTecnico();
  const movil = useIsMobile();
  const [editar, setEditar] = useState(null);
  const lista = t.importaciones.filter((i) => !t.especialidad || i.especialidad_id === t.especialidad || proveedorEnEsp(t.proveedores.find((p) => p.id === i.proveedor_id) || {}, t.especialidad))
    .sort((a, b) => (b.correlativo || "").localeCompare(a.correlativo || ""));
  const provNombre = (id) => t.proveedores.find((p) => p.id === id)?.nombre || "—";
  if (editar) return <EditorImp imp={editar} onClose={() => setEditar(null)} />;
  return (
    <Page title="Importaciones" subtitle="País de origen, proveedor, moneda y tipo de cambio, con el costo puesto en Guatemala" actions={<Btn onClick={() => setEditar({})}>+ Nueva importación</Btn>}>
      {movil ? lista.map((i) => (
        <MCard key={i.id} onClick={() => setEditar(i)}>
          <div style={{ display: "flex", justifyContent: "space-between" }}><b style={{ fontFamily: "monospace" }}>{i.correlativo}</b><Badge text={i.estado} tone={i.estado === "Recibido" ? "Realizado" : "Programado"} /></div>
          <div>{provNombre(i.proveedor_id)} · {i.pais_origen}</div>
          <div style={{ fontSize: 12, color: C.g700 }}>{fmtFecha(i.fecha)} · {i.moneda} a Q {Number(i.tipo_cambio).toFixed(2)} · <b>{money(costeoImportacion(i).totalGTQ)}</b></div>
        </MCard>
      )) : (
        <Table head={["Número", "Fecha", "Proveedor", "Origen", "Moneda", "Productos", "Total puesto", "Estado"]} empty={lista.length ? null : "Todavía no hay importaciones."}>
          {lista.map((i) => (
            <tr key={i.id} onClick={() => setEditar(i)} style={{ cursor: "pointer" }}>
              <Td style={{ fontFamily: "monospace", fontWeight: 600, color: C.primary }}>{i.correlativo}</Td>
              <Td>{fmtFecha(i.fecha)}</Td><Td>{provNombre(i.proveedor_id)}</Td><Td>{i.pais_origen}</Td>
              <Td>{i.moneda} · Q {Number(i.tipo_cambio).toFixed(4)}</Td><Td>{i.items?.length || 0}</Td>
              <Td style={{ fontWeight: 600 }}>{money(costeoImportacion(i).totalGTQ)}</Td>
              <Td><Badge text={i.estado} tone={i.estado === "Recibido" ? "Realizado" : "Programado"} /></Td>
            </tr>
          ))}
        </Table>
      )}
    </Page>
  );
}
