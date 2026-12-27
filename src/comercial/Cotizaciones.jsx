import { useMemo, useState } from "react";
import { C } from "../tecnico/theme.js";
import { useTecnico } from "../tecnico/store.jsx";
import { uid, fileUrl } from "../tecnico/db.js";
import { Page, Btn, Badge, Modal, Field, Input, Select, Textarea, Card, Table, Td, grid, useIsMobile, MCard } from "../tecnico/ui.jsx";
import { enEspecialidad, nombresEsp, Imagen } from "./comun.jsx";
import { money } from "./costeo.js";
import { hoy, fmtFecha } from "../tecnico/logic.js";

const ESTADOS = ["Borrador", "Enviada", "Autorizada", "Ganada", "Perdida"];
const TIPOS_OP = ["Venta", "Mantenimiento", "Arrendamiento", "Garantía"];
const precioLista = (p, categoria) => Number(categoria === "Público" ? p.precio_publico : p.precio_privado) || 0;

const lineaDesde = (p, categoria) => ({
  key: uid(), producto_id: p.id, codigo: p.codigo, nombre: p.nombre, imagen: p.imagen || null,
  descripcion: p.descripcion || "", texto_extra: "", cantidad: 1, precio: precioLista(p, categoria),
});

export const totalesCot = (c) => {
  const sub = (c.items || []).reduce((a, it) => a + it.cantidad * it.precio + (it.accesorios || []).reduce((b, ac) => b + ac.cantidad * ac.precio, 0), 0);
  const desc = c.descuento_pct ? (sub * Number(c.descuento_pct)) / 100 : 0;
  return { sub, desc, total: sub - desc };
};

function siguienteCorrelativo(cots) {
  const y = new Date().getFullYear();
  const n = cots.map((c) => (c.correlativo || "").match(new RegExp(`^COT-${y}-(\\d+)$`))).filter(Boolean).map((m) => Number(m[1]));
  return `COT-${y}-${String((n.length ? Math.max(...n) : 0) + 1).padStart(4, "0")}`;
}

// ---------- Elegir equipo principal (solo los de la especialidad) ----------
function ElegirEquipo({ especialidad, onElegir, onClose }) {
  const t = useTecnico();
  const [q, setQ] = useState("");
  const lista = t.productos.filter((p) => p.tipo === "equipo" && p.activo !== false && enEspecialidad(p, especialidad)
    && (!q || `${p.codigo} ${p.nombre} ${p.modelo}`.toLowerCase().includes(q.toLowerCase())));
  return (
    <Modal title="Agregar equipo" onClose={onClose}>
      <Input autoFocus placeholder="Buscar equipo" value={q} onChange={(e) => setQ(e.target.value)} />
      <p style={{ fontSize: 11, color: C.g500 }}>{especialidad ? `Solo equipos de ${nombresEsp([especialidad], t.especialidades)}.` : "Todas las especialidades."}</p>
      {lista.map((p) => (
        <div key={p.id} onClick={() => { onElegir(p); onClose(); }} style={{ display: "flex", gap: 10, alignItems: "center", padding: 8, borderRadius: 8, cursor: "pointer", borderBottom: `1px solid ${C.g100}` }}>
          <Imagen path={p.imagen} size={48} />
          <div style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 13 }}>{p.nombre}</b><div style={{ fontSize: 11, color: C.g500 }}>{p.codigo} · {nombresEsp(p.especialidad_ids, t.especialidades)}</div></div>
        </div>
      ))}
      {!lista.length && <p style={{ fontSize: 13, color: C.g500 }}>No hay equipos con ese filtro.</p>}
    </Modal>
  );
}

// ---------- Texto editable solo en esta cotización ----------
function TextoCot({ label, value, base, onChange, rows = 3 }) {
  const editado = (value || "") !== (base || "");
  return (
    <Field label={<>{label} {editado && <span style={{ color: C.warning, textTransform: "none" }}>· editado solo aquí <button type="button" onClick={() => onChange(base || "")} style={{ border: "none", background: "none", color: C.primary, cursor: "pointer", fontSize: 11, padding: 0 }}>(volver al texto base)</button></span>}</>}>
      <Textarea rows={rows} value={value || ""} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

function PrecioCot({ value, base, onChange }) {
  const editado = Number(value) !== Number(base);
  return (
    <div>
      <Input type="number" step="0.01" value={value} onChange={(e) => onChange(Number(e.target.value) || 0)} style={{ borderColor: editado ? C.warning : undefined }} />
      {editado && <div style={{ fontSize: 10, color: C.warning }}>Base {money(base)} · <button type="button" onClick={() => onChange(base)} style={{ border: "none", background: "none", color: C.primary, cursor: "pointer", fontSize: 10, padding: 0 }}>usar base</button></div>}
    </div>
  );
}

// ---------- Línea de equipo con sus accesorios ----------
function LineaEquipo({ it, categoria, onChange, onQuitar }) {
  const t = useTecnico();
  const movil = useIsMobile();
  const [abrirAcc, setAbrirAcc] = useState(false);
  const prod = t.productos.find((p) => p.id === it.producto_id);
  const compatibles = t.productos.filter((a) => a.tipo === "accesorio" && a.activo !== false && (a.compatibles || []).includes(it.producto_id));
  const setAcc = (key, k, v) => onChange({ ...it, accesorios: it.accesorios.map((a) => (a.key === key ? { ...a, [k]: v } : a)) });
  const agregarAcc = (a) => onChange({ ...it, accesorios: [...(it.accesorios || []), lineaDesde(a, categoria)] });
  const yaEsta = (id) => (it.accesorios || []).some((a) => a.producto_id === id);
  const subtotal = it.cantidad * it.precio + (it.accesorios || []).reduce((b, ac) => b + ac.cantidad * ac.precio, 0);

  return (
    <div style={{ border: `1px solid ${C.g200}`, borderRadius: 12, padding: 14, marginBottom: 12, background: "white" }}>
      <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
        <Imagen path={it.imagen} size={movil ? 64 : 84} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
            <div><b>{it.nombre}</b><div style={{ fontSize: 11, color: C.g500 }}>{it.codigo}</div></div>
            <Btn small kind="danger" onClick={onQuitar}>Quitar</Btn>
          </div>
          <div className="eq-grid" style={{ ...grid(3), marginTop: 10 }}>
            <Field label="Cantidad"><Input type="number" min="1" value={it.cantidad} onChange={(e) => onChange({ ...it, cantidad: Math.max(1, parseInt(e.target.value) || 1) })} /></Field>
            <Field label="Precio unitario (Q)"><PrecioCot value={it.precio} base={prod ? precioLista(prod, categoria) : it.precio} onChange={(v) => onChange({ ...it, precio: v })} /></Field>
            <Field label="Subtotal con accesorios"><div style={{ padding: "8px 0", fontWeight: 700 }}>{money(subtotal)}</div></Field>
          </div>
        </div>
      </div>
      <div style={{ marginTop: 10 }}>
        <TextoCot label="Descripción" value={it.descripcion} base={prod?.descripcion} onChange={(v) => onChange({ ...it, descripcion: v })} />
        <div style={{ height: 8 }} />
        <Field label="Texto adicional para esta cotización"><Textarea rows={2} value={it.texto_extra || ""} onChange={(e) => onChange({ ...it, texto_extra: e.target.value })} placeholder="Ej.: incluye instalación y capacitación al personal" /></Field>
      </div>

      <div style={{ marginTop: 12, background: C.g100, borderRadius: 10, padding: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <b style={{ fontSize: 12, color: C.g700 }}>ACCESORIOS DE ESTE EQUIPO ({(it.accesorios || []).length})</b>
          <Btn small kind="ghost" onClick={() => setAbrirAcc(!abrirAcc)}>{abrirAcc ? "Cerrar" : `+ Accesorios (${compatibles.length} compatibles)`}</Btn>
        </div>
        {abrirAcc && (
          <div style={{ marginTop: 8, display: "grid", gap: 6 }}>
            {compatibles.map((a) => (
              <div key={a.id} style={{ display: "flex", gap: 8, alignItems: "center", background: "white", borderRadius: 8, padding: 6, fontSize: 12 }}>
                <Imagen path={a.imagen} size={36} radius={6} />
                <span style={{ flex: 1, minWidth: 0 }}><b>{a.nombre}</b><br /><span style={{ color: C.g500 }}>{money(precioLista(a, categoria))}</span></span>
                <Btn small kind={yaEsta(a.id) ? "ghost" : "accent"} disabled={yaEsta(a.id)} onClick={() => agregarAcc(a)}>{yaEsta(a.id) ? "Agregado" : "Agregar"}</Btn>
              </div>
            ))}
            {!compatibles.length && <span style={{ fontSize: 12, color: C.g500 }}>Este equipo no tiene accesorios ligados en el catálogo.</span>}
          </div>
        )}
        {(it.accesorios || []).map((a) => {
          const pa = t.productos.find((p) => p.id === a.producto_id);
          return (
            <div key={a.key} style={{ background: "white", borderRadius: 8, padding: 10, marginTop: 8, borderLeft: `3px solid ${C.accent}` }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <Imagen path={a.imagen} size={40} radius={6} />
                <b style={{ flex: 1, fontSize: 13 }}>{a.nombre}</b>
                <Btn small kind="danger" onClick={() => onChange({ ...it, accesorios: it.accesorios.filter((x) => x.key !== a.key) })}>Quitar</Btn>
              </div>
              <div className="eq-grid" style={{ ...grid(3), marginTop: 8 }}>
                <Field label="Cantidad"><Input type="number" min="1" value={a.cantidad} onChange={(e) => setAcc(a.key, "cantidad", Math.max(1, parseInt(e.target.value) || 1))} /></Field>
                <Field label="Precio (Q)"><PrecioCot value={a.precio} base={pa ? precioLista(pa, categoria) : a.precio} onChange={(v) => setAcc(a.key, "precio", v)} /></Field>
                <Field label="Subtotal"><div style={{ padding: "8px 0", fontWeight: 600 }}>{money(a.cantidad * a.precio)}</div></Field>
              </div>
              <div style={{ marginTop: 6 }}><TextoCot label="Descripción" rows={2} value={a.descripcion} base={pa?.descripcion} onChange={(v) => setAcc(a.key, "descripcion", v)} /></div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------- Documento para imprimir o guardar en PDF ----------
async function imprimir(cotOPromesa) {
  const w = window.open("", "_blank"); // se abre ya, antes de esperar, para que el celular no la bloquee
  if (!w) { alert("Permite las ventanas emergentes para imprimir."); return; }
  w.document.write("<p style='font-family:sans-serif'>Preparando cotización…</p>");
  const cot = await cotOPromesa;
  const paths = [...new Set(cot.items.flatMap((it) => [it.imagen, ...(it.accesorios || []).map((a) => a.imagen)]).filter(Boolean))];
  const urls = Object.fromEntries(await Promise.all(paths.map(async (p) => [p, await fileUrl(p).catch(() => null)])));
  const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])).replace(/\n/g, "<br>");
  const img = (p, s) => (p && urls[p] ? `<img src="${urls[p]}" style="width:${s}px;height:${s}px;object-fit:contain">` : "");
  const tot = totalesCot(cot);
  const filas = cot.items.map((it) => `
    <tr class="eq"><td>${img(it.imagen, 90)}</td><td><b>${esc(it.nombre)}</b><div class="cod">${esc(it.codigo)}</div><div>${esc(it.descripcion)}</div>${it.texto_extra ? `<div class="extra">${esc(it.texto_extra)}</div>` : ""}</td>
      <td class="n">${it.cantidad}</td><td class="n">${money(it.precio)}</td><td class="n">${money(it.cantidad * it.precio)}</td></tr>
    ${(it.accesorios || []).map((a) => `<tr class="acc"><td>${img(a.imagen, 48)}</td><td><span class="tag">Accesorio</span> <b>${esc(a.nombre)}</b><div>${esc(a.descripcion)}</div></td>
      <td class="n">${a.cantidad}</td><td class="n">${money(a.precio)}</td><td class="n">${money(a.cantidad * a.precio)}</td></tr>`).join("")}`).join("");
  w.document.open();
  w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(cot.correlativo)}</title>
  <style>body{font-family:'Segoe UI',system-ui,sans-serif;color:#1A2332;margin:24px;font-size:12px}h1{color:#0F4C81;margin:0;font-size:22px}
  .top{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #0F4C81;padding-bottom:10px;margin-bottom:14px}
  table{width:100%;border-collapse:collapse}th{background:#F0F4F8;text-align:left;padding:6px;font-size:11px}td{padding:6px;vertical-align:top;border-bottom:1px solid #EEF2F7}
  .n{text-align:right;white-space:nowrap}.acc td{background:#FAFCFE}.acc td:nth-child(2){padding-left:24px}.cod{color:#8896A8;font-size:10px}.extra{margin-top:4px;color:#00796B}
  .tag{background:#E0F2F1;color:#00796B;border-radius:8px;padding:1px 6px;font-size:10px}.tot{margin-left:auto;width:260px;margin-top:10px}.tot div{display:flex;justify-content:space-between;padding:3px 0}
  .big{font-size:16px;font-weight:700;color:#0F4C81;border-top:2px solid #0F4C81;padding-top:6px}.box{background:#F7F9FC;border-radius:8px;padding:10px;margin-top:14px}
  @media print{body{margin:10mm}.noprint{display:none}}</style></head><body>
  <div class="noprint" style="text-align:right;margin-bottom:10px"><button onclick="window.print()" style="padding:8px 14px;background:#0F4C81;color:white;border:none;border-radius:6px">Imprimir o guardar PDF</button></div>
  <div class="top"><div><h1>EQUIMED</h1><div style="color:#8896A8">Equipo médico</div></div>
  <div style="text-align:right"><b>Cotización ${esc(cot.correlativo)}</b><br>Fecha: ${fmtFecha(cot.fecha)}<br>${esc(cot.tipo_operacion)}</div></div>
  <div><b>Para:</b> ${esc(cot.cliente_nombre)}<br>${esc(cot.cliente_direccion)}${cot.entrega_direccion ? `<br><b>Entrega:</b> ${esc(cot.entrega_direccion)} (${esc(cot.entrega_tipo)})` : ""}</div>
  <p>${esc(cot.introduccion)}</p>
  <table><thead><tr><th></th><th>Descripción</th><th class="n">Cant.</th><th class="n">Precio</th><th class="n">Total</th></tr></thead><tbody>${filas}</tbody></table>
  <div class="tot"><div><span>Subtotal</span><span>${money(tot.sub)}</span></div>${tot.desc ? `<div><span>Descuento (${cot.descuento_pct} %)</span><span>- ${money(tot.desc)}</span></div>` : ""}<div class="big"><span>Total</span><span>${money(tot.total)}</span></div></div>
  <div class="box"><b>Condiciones</b><br>${esc(cot.condiciones)}</div>
  ${cot.observaciones ? `<div class="box"><b>Observaciones</b><br>${esc(cot.observaciones)}</div>` : ""}
  <p style="margin-top:30px">${esc(cot.firmante || "")}<br><span style="color:#8896A8">${esc(cot.firma || "")}</span></p>
  </body></html>`);
  w.document.close();
}

// ---------- Editor ----------
function EditorCot({ cotizacion, onClose }) {
  const t = useTecnico();
  const textos = t.ajustes.find((a) => a.id === "textos") || {};
  const [c, setC] = useState(() => cotizacion.id ? cotizacion : {
    correlativo: siguienteCorrelativo(t.cotizaciones), fecha: hoy(), tipo_operacion: "Venta", estado: "Borrador",
    especialidad_id: t.especialidad || "", cliente_id: "", cliente_nombre: "", cliente_direccion: "", categoria: "Privado",
    entrega_direccion: "", entrega_tipo: "Ciudad", firmante: "", introduccion: textos.introduccion || "", condiciones: textos.condiciones || "",
    firma: textos.firma || "", observaciones: "", descuento_pct: 0, items: [], demo: false,
  });
  const [elegir, setElegir] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const set = (k, v) => setC((x) => ({ ...x, [k]: v }));
  const tot = totalesCot(c);

  const elegirCliente = (id) => {
    const cl = t.clientes.find((x) => x.id === id);
    setC((x) => ({ ...x, cliente_id: id, cliente_nombre: cl?.nombre || "", cliente_direccion: cl?.direccion || "", categoria: cl?.categoria || x.categoria }));
  };
  // Al cambiar Público/Privado se actualizan solo los precios que no se tocaron a mano.
  const cambiarCategoria = (cat) => setC((x) => {
    const ajusta = (l) => { const p = t.productos.find((pp) => pp.id === l.producto_id); return p && Number(l.precio) === precioLista(p, x.categoria) ? { ...l, precio: precioLista(p, cat) } : l; };
    return { ...x, categoria: cat, items: x.items.map((it) => ({ ...ajusta(it), accesorios: (it.accesorios || []).map(ajusta) })) };
  });
  const guardar = async () => {
    setGuardando(true);
    try { const r = await t.guardar("cotizaciones", { ...c, total: tot.total, actualizado: new Date().toISOString() }); setC(r); return r; }
    finally { setGuardando(false); }
  };

  return (
    <Page title={cotizacion.id ? `Cotización ${c.correlativo}` : "Nueva cotización"} subtitle="Los cambios de texto y precio aquí no tocan el catálogo"
      actions={<><Btn kind="ghost" onClick={onClose}>Volver</Btn><Btn kind="ghost" onClick={() => imprimir(guardar())}>Ver e imprimir</Btn><Btn onClick={async () => { await guardar(); onClose(); }} disabled={guardando}>Guardar</Btn></>}>
      <Card title="Encabezado">
        <div className="eq-grid" style={grid(4)}>
          <Field label="Correlativo"><Input value={c.correlativo} readOnly style={{ background: C.g100, fontFamily: "monospace" }} /></Field>
          <Field label="Fecha"><Input type="date" value={c.fecha} onChange={(e) => set("fecha", e.target.value)} /></Field>
          <Field label="Operación"><Select value={c.tipo_operacion} onChange={(e) => set("tipo_operacion", e.target.value)} options={TIPOS_OP} /></Field>
          <Field label="Estado"><Select value={c.estado} onChange={(e) => set("estado", e.target.value)} options={ESTADOS} /></Field>
          <Field label="Cliente" span={2}><Select value={c.cliente_id} onChange={(e) => elegirCliente(e.target.value)} options={[{ value: "", label: "Elige el cliente…" }, ...t.clientes.slice().sort((a, b) => a.nombre.localeCompare(b.nombre)).map((x) => ({ value: x.id, label: x.nombre }))]} /></Field>
          <Field label="Lista de precios"><Select value={c.categoria} onChange={(e) => cambiarCategoria(e.target.value)} options={[{ value: "Privado", label: "Privado" }, { value: "Público", label: "Público (gobierno)" }]} /></Field>
          <Field label="Especialidad"><Select value={c.especialidad_id} onChange={(e) => set("especialidad_id", e.target.value)} options={[{ value: "", label: "Todas" }, ...t.especialidades.filter((e) => e.activo !== false).map((e) => ({ value: e.id, label: e.nombre }))]} /></Field>
          <Field label="Dirección del cliente" span={2}><Input value={c.cliente_direccion} onChange={(e) => set("cliente_direccion", e.target.value)} /></Field>
          <Field label="Dirección de entrega"><Input value={c.entrega_direccion} onChange={(e) => set("entrega_direccion", e.target.value)} /></Field>
          <Field label="Entrega"><Select value={c.entrega_tipo} onChange={(e) => set("entrega_tipo", e.target.value)} options={["Ciudad", "Departamental"]} /></Field>
          <Field label="Firmante" span={2}><Input value={c.firmante} onChange={(e) => set("firmante", e.target.value)} /></Field>
        </div>
        <div style={{ marginTop: 12 }}><TextoCot label="Introducción" value={c.introduccion} base={textos.introduccion} onChange={(v) => set("introduccion", v)} rows={2} /></div>
      </Card>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "18px 0 10px" }}>
        <h3 style={{ margin: 0, fontSize: 15, color: C.g900 }}>Equipos ({c.items.length})</h3>
        <Btn onClick={() => setElegir(true)}>+ Agregar equipo</Btn>
      </div>
      {!c.items.length && <p style={{ fontSize: 13, color: C.g500 }}>Agrega un equipo; luego eliges sus accesorios compatibles.</p>}
      {c.items.map((it) => (
        <LineaEquipo key={it.key} it={it} categoria={c.categoria}
          onChange={(nuevo) => set("items", c.items.map((x) => (x.key === it.key ? nuevo : x)))}
          onQuitar={() => set("items", c.items.filter((x) => x.key !== it.key))} />
      ))}

      <Card title="Totales y condiciones" style={{ marginTop: 6 }}>
        <div style={{ maxWidth: 320, marginLeft: "auto", fontSize: 13 }}>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 0" }}><span>Subtotal</span><b>{money(tot.sub)}</b></div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "4px 0", gap: 8 }}><span>Descuento %</span><Input type="number" min="0" max="100" value={c.descuento_pct} onChange={(e) => set("descuento_pct", Number(e.target.value) || 0)} style={{ width: 90 }} /></div>
          {tot.desc > 0 && <div style={{ display: "flex", justifyContent: "space-between", color: C.danger }}><span>Descuento</span><span>- {money(tot.desc)}</span></div>}
          <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderTop: `2px solid ${C.g200}`, marginTop: 4, fontSize: 16 }}><b>Total</b><b style={{ color: C.primary }}>{money(tot.total)}</b></div>
        </div>
        <TextoCot label="Condiciones" value={c.condiciones} base={textos.condiciones} onChange={(v) => set("condiciones", v)} rows={4} />
        <div style={{ height: 8 }} />
        <Field label="Observaciones"><Textarea value={c.observaciones} onChange={(e) => set("observaciones", e.target.value)} /></Field>
      </Card>
      {elegir && <ElegirEquipo especialidad={c.especialidad_id} onClose={() => setElegir(false)} onElegir={(p) => set("items", [...c.items, { ...lineaDesde(p, c.categoria), accesorios: [] }])} />}
    </Page>
  );
}

function TextosBase({ onClose }) {
  const t = useTecnico();
  const [f, setF] = useState(t.ajustes.find((a) => a.id === "textos") || { id: "textos", introduccion: "", condiciones: "", firma: "" });
  return (
    <Modal title="Textos base de las cotizaciones" onClose={onClose}
      footer={<><Btn kind="ghost" onClick={onClose}>Cancelar</Btn><Btn onClick={async () => { await t.guardar("ajustes", { ...f, id: "textos" }); onClose(); }}>Guardar</Btn></>}>
      <p style={{ fontSize: 12, color: C.g500, marginTop: 0 }}>Salen en cada cotización nueva. Lo que cambies dentro de una cotización no modifica estos textos.</p>
      <Field label="Introducción"><Textarea value={f.introduccion} onChange={(e) => setF({ ...f, introduccion: e.target.value })} /></Field>
      <div style={{ height: 10 }} />
      <Field label="Condiciones"><Textarea rows={5} value={f.condiciones} onChange={(e) => setF({ ...f, condiciones: e.target.value })} /></Field>
      <div style={{ height: 10 }} />
      <Field label="Firma"><Input value={f.firma} onChange={(e) => setF({ ...f, firma: e.target.value })} /></Field>
    </Modal>
  );
}

export default function Cotizaciones({ categoria = "all" }) {
  const t = useTecnico();
  const movil = useIsMobile();
  const [editar, setEditar] = useState(null);
  const [textos, setTextos] = useState(false);
  const [q, setQ] = useState("");
  const [estado, setEstado] = useState("Todos");
  const lista = useMemo(() => t.cotizaciones
    .filter((c) => (!t.especialidad || c.especialidad_id === t.especialidad) && (categoria === "all" || c.categoria === categoria)
      && (estado === "Todos" || c.estado === estado) && (!q || `${c.correlativo} ${c.cliente_nombre}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (b.correlativo || "").localeCompare(a.correlativo || "")), [t.cotizaciones, t.especialidad, categoria, estado, q]);

  if (editar) return <EditorCot cotizacion={editar} onClose={() => setEditar(null)} />;
  const duplicar = (c) => setEditar({ ...c, id: undefined, correlativo: siguienteCorrelativo(t.cotizaciones), fecha: hoy(), estado: "Borrador" });

  return (
    <Page title="Cotizaciones" subtitle={t.especialidad ? `Especialidad: ${nombresEsp([t.especialidad], t.especialidades)}` : "Equipo principal con sus accesorios"}
      actions={<><Btn kind="ghost" onClick={() => setTextos(true)}>Textos base</Btn><Btn onClick={() => setEditar({})}>+ Nueva cotización</Btn></>}>
      <div className="eq-grid" style={{ ...grid(2), marginBottom: 12 }}>
        <Input placeholder="Buscar por número o cliente" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select value={estado} onChange={(e) => setEstado(e.target.value)} options={["Todos", ...ESTADOS]} />
      </div>
      {movil ? lista.map((c) => (
        <MCard key={c.id} onClick={() => setEditar(c)}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><b style={{ fontFamily: "monospace" }}>{c.correlativo}</b><Badge text={c.estado} tone={c.estado === "Ganada" ? "Realizado" : c.estado === "Perdida" ? "Vencido" : "Programado"} /></div>
          <div style={{ fontWeight: 600 }}>{c.cliente_nombre || "Sin cliente"}</div>
          <div style={{ color: C.g700 }}>{fmtFecha(c.fecha)} · {c.items?.length || 0} equipos · <b>{money(totalesCot(c).total)}</b></div>
        </MCard>
      )) : (
        <Table head={["Número", "Fecha", "Cliente", "Especialidad", "Equipos", "Total", "Estado", ""]} empty={lista.length ? null : "Todavía no hay cotizaciones con este filtro."}>
          {lista.map((c) => (
            <tr key={c.id}>
              <Td style={{ fontFamily: "monospace", fontWeight: 600, color: C.primary, cursor: "pointer" }}><span onClick={() => setEditar(c)}>{c.correlativo}</span></Td>
              <Td>{fmtFecha(c.fecha)}</Td>
              <Td>{c.cliente_nombre}<div style={{ fontSize: 11, color: C.g500 }}>{c.categoria}</div></Td>
              <Td style={{ fontSize: 12 }}>{nombresEsp([c.especialidad_id], t.especialidades) || "—"}</Td>
              <Td>{c.items?.length || 0}</Td>
              <Td style={{ fontWeight: 600 }}>{money(totalesCot(c).total)}</Td>
              <Td><Badge text={c.estado} tone={c.estado === "Ganada" ? "Realizado" : c.estado === "Perdida" ? "Vencido" : "Programado"} /></Td>
              <Td><div style={{ display: "flex", gap: 6 }}><Btn small kind="ghost" onClick={() => setEditar(c)}>Abrir</Btn><Btn small kind="ghost" onClick={() => imprimir(c)}>Imprimir</Btn><Btn small kind="ghost" onClick={() => duplicar(c)}>Duplicar</Btn></div></Td>
            </tr>
          ))}
        </Table>
      )}
      {textos && <TextosBase onClose={() => setTextos(false)} />}
    </Page>
  );
}
