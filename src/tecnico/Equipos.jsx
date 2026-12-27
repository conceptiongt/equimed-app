import { useMemo, useState } from "react";
import { C, COBERTURAS } from "./theme.js";
import { useTecnico } from "./store.jsx";
import { Page, Btn, Badge, Modal, Field, Input, Select, Textarea, Table, Td, grid, useIsMobile, MCard } from "./ui.jsx";
import { fmtFecha, garantiaVence, estadoVisible, hoy, diffDays } from "./logic.js";
import { ServicioModal } from "./Servicios.jsx";

const VACIO = { tipo: "", marca: "", modelo: "", serie: "", cliente: "", direccion: "", telefono: "", fecha_entrega: hoy(), garantia_meses: 12, mantenimientos_ofrecidos: 4, cobertura: "Garantía", notas: "", demo: false };

function EquipoModal({ equipo, onClose }) {
  const t = useTecnico();
  const nuevo = !equipo.id;
  const [f, setF] = useState({ ...VACIO, ...equipo });
  const [generar, setGenerar] = useState(true);
  const [srv, setSrv] = useState(null);
  const movilFicha = useIsMobile();
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const clientes = useMemo(() => [...new Set(t.equipos.map((e) => e.cliente).filter(Boolean))].sort(), [t.equipos]);
  const servicios = t.servicios.filter((s) => s.equipo_id === f.id).sort((a, b) => (a.fecha_programada || "").localeCompare(b.fecha_programada || ""));
  const dup = f.serie && t.equipos.find((e) => e.id !== f.id && e.serie && e.serie.trim().toLowerCase() === f.serie.trim().toLowerCase());

  const guardar = async () => {
    const e = await t.guardarEquipo({ ...f, garantia_meses: Number(f.garantia_meses) || 0, mantenimientos_ofrecidos: Number(f.mantenimientos_ofrecidos) || 0 }, { generar: nuevo && generar });
    if (nuevo) setF(e); else onClose();
  };
  const v = garantiaVence(f);

  return (
    <Modal title={nuevo ? "Nuevo equipo" : `${f.tipo} ${f.marca} ${f.modelo}`} width={820} onClose={onClose}
      footer={<><Btn kind="ghost" onClick={onClose}>Cerrar</Btn><Btn onClick={guardar} disabled={!f.tipo || !f.cliente}>{nuevo ? "Guardar equipo" : "Guardar cambios"}</Btn></>}>
      <div className="eq-grid" style={grid(3)}>
        <Field label="Tipo de equipo"><Input value={f.tipo} onChange={(e) => set("tipo", e.target.value)} placeholder="Monitor de signos vitales" /></Field>
        <Field label="Marca"><Input value={f.marca} onChange={(e) => set("marca", e.target.value)} /></Field>
        <Field label="Modelo"><Input value={f.modelo} onChange={(e) => set("modelo", e.target.value)} /></Field>
        <Field label="Número de serie">
          <Input value={f.serie} onChange={(e) => set("serie", e.target.value)} />
          {dup && <span style={{ fontSize: 11, color: C.danger }}>Ya existe esta serie en {dup.cliente}</span>}
        </Field>
        <Field label="Cliente / hospital" span={2}>
          <Input list="eq-clientes" value={f.cliente} onChange={(e) => set("cliente", e.target.value)} />
          <datalist id="eq-clientes">{clientes.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <Field label="Dirección" span={2}><Input value={f.direccion} onChange={(e) => set("direccion", e.target.value)} /></Field>
        <Field label="Teléfono de contacto"><Input value={f.telefono} onChange={(e) => set("telefono", e.target.value)} /></Field>
        <Field label="Fecha de venta / entrega"><Input type="date" value={f.fecha_entrega || ""} onChange={(e) => set("fecha_entrega", e.target.value)} /></Field>
        <Field label="Garantía (meses)"><Input type="number" min="0" value={f.garantia_meses} onChange={(e) => set("garantia_meses", e.target.value)} /></Field>
        <Field label="Mantenimientos en la garantía"><Input type="number" min="0" max="12" value={f.mantenimientos_ofrecidos} onChange={(e) => set("mantenimientos_ofrecidos", e.target.value)} /></Field>
        <Field label="Especialidad"><Select value={f.especialidad_id || ""} onChange={(e) => set("especialidad_id", e.target.value)} options={[{ value: "", label: "Sin especialidad" }, ...t.especialidades.filter((x) => x.activo !== false).map((x) => ({ value: x.id, label: x.nombre }))]} /></Field>
        <Field label="Se atiende por"><Select value={f.cobertura} onChange={(e) => set("cobertura", e.target.value)} options={COBERTURAS} /></Field>
        <Field label="Garantía vence"><div style={{ fontSize: 13, padding: "8px 0" }}>{v ? fmtFecha(v) : "—"}</div></Field>
        <Field label="Notas" span={3}><Textarea value={f.notas} onChange={(e) => set("notas", e.target.value)} placeholder="Contrato, calendario que manda el hospital, contacto del área…" /></Field>
      </div>
      {nuevo && !f.id && (
        <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 12, fontSize: 13, color: C.g700 }}>
          <input type="checkbox" checked={generar} onChange={(e) => setGenerar(e.target.checked)} />
          Programar los mantenimientos automáticamente, repartidos en el tiempo de garantía
        </label>
      )}
      {f.id && (
        <div style={{ marginTop: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <h4 style={{ margin: 0, fontSize: 14, color: C.g900 }}>Servicios de este equipo</h4>
            <Btn small onClick={() => setSrv({ nuevo: true })}>+ Agregar servicio</Btn>
          </div>
          {movilFicha ? servicios.map((s) => (
            <MCard key={s.id} onClick={() => setSrv(s)}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><b>{s.tipo === "Mantenimiento preventivo" ? `${s.numero}.º mantenimiento` : s.tipo}</b><Badge text={estadoVisible(s)} /></div>
              <div style={{ color: C.g700, marginTop: 2 }}>{fmtFecha(s.fecha_realizada || s.fecha_programada)} · {t.tecnicos.find((x) => x.id === s.tecnico_id)?.nombre || "Sin técnico"}</div>
              <div style={{ fontSize: 12, color: s.hoja_servicio ? C.g700 : s.estado === "Realizado" ? C.warning : C.g500 }}>{s.hoja_servicio ? `📄 ${s.hoja_nombre || "Escaneo"}` : s.estado === "Realizado" ? "Falta subir la hoja" : "Sin hoja todavía"}</div>
            </MCard>
          )) : (
          <Table head={["Servicio", "Fecha", "Técnico", "Hoja de servicio", "Estado"]} empty={servicios.length ? null : "Sin servicios todavía."}>
            {servicios.map((s) => (
              <tr key={s.id} onClick={() => setSrv(s)} style={{ cursor: "pointer" }}>
                <Td>{s.tipo === "Mantenimiento preventivo" ? `${s.numero}.º mantenimiento` : s.tipo}</Td>
                <Td>{fmtFecha(s.fecha_realizada || s.fecha_programada)}</Td>
                <Td>{t.tecnicos.find((x) => x.id === s.tecnico_id)?.nombre || <span style={{ color: C.danger }}>Sin técnico</span>}</Td>
                <Td>{s.hoja_servicio ? `📄 ${s.hoja_nombre || "Escaneo"}` : s.estado === "Realizado" ? <span style={{ color: C.warning }}>Falta subir</span> : "—"}</Td>
                <Td><Badge text={estadoVisible(s)} /></Td>
              </tr>
            ))}
          </Table>
          )}
        </div>
      )}
      {srv && <ServicioModal servicio={srv.nuevo ? null : srv} equipoId={f.id} onClose={() => setSrv(null)} />}
    </Modal>
  );
}

const celdaMant = (s, tecById) => {
  if (!s) return <span style={{ color: C.g300 }}>—</span>;
  const est = estadoVisible(s);
  const color = est === "Realizado" ? C.success : est === "Vencido" ? C.danger : est === "Próximo" ? "#B26A00" : C.g700;
  return (
    <div style={{ fontSize: 11, lineHeight: 1.4 }}>
      <div style={{ color, fontWeight: 600 }}>{fmtFecha(s.fecha_realizada || s.fecha_programada)}</div>
      <div style={{ color: C.g500 }}>{tecById.get(s.tecnico_id)?.nombre?.replace(" (prueba)", "") || "Sin técnico"}{s.hoja_servicio ? " · 📄" : ""}</div>
    </div>
  );
};

export default function Equipos() {
  const t = useTecnico();
  const [q, setQ] = useState("");
  const [cliente, setCliente] = useState("Todos");
  const [garantia, setGarantia] = useState("Todas");
  const [abrir, setAbrir] = useState(null);
  const movil = useIsMobile();
  const tecById = useMemo(() => new Map(t.tecnicos.map((x) => [x.id, x])), [t.tecnicos]);
  const clientes = useMemo(() => ["Todos", ...new Set(t.equipos.map((e) => e.cliente).filter(Boolean))].sort(), [t.equipos]);
  const prevPorEquipo = useMemo(() => {
    const m = new Map();
    t.servicios.filter((s) => s.tipo === "Mantenimiento preventivo").forEach((s) => {
      if (!m.has(s.equipo_id)) m.set(s.equipo_id, {});
      m.get(s.equipo_id)[s.numero] = s;
    });
    return m;
  }, [t.servicios]);

  const filas = t.equipos.filter((e) => {
    if (t.especialidad && e.especialidad_id !== t.especialidad) return false;
    if (cliente !== "Todos" && e.cliente !== cliente) return false;
    const v = garantiaVence(e);
    if (garantia === "Vigente" && !(v && v >= hoy())) return false;
    if (garantia === "Vencida" && !(v && v < hoy())) return false;
    if (garantia === "Por vencer" && !(v && diffDays(v, hoy()) >= 0 && diffDays(v, hoy()) <= 60)) return false;
    if (q && !`${e.tipo} ${e.marca} ${e.modelo} ${e.serie} ${e.cliente}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  }).sort((a, b) => (a.cliente || "").localeCompare(b.cliente || "") || (a.tipo || "").localeCompare(b.tipo || ""));

  return (
    <Page title="Equipos" subtitle={`${t.equipos.length} equipos registrados`} actions={<Btn onClick={() => setAbrir({})}>+ Nuevo equipo</Btn>}>
      <div className="eq-grid" style={{ ...grid(3), marginBottom: 14 }}>
        <Input placeholder="Buscar por tipo, marca, modelo, serie o cliente" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select value={cliente} onChange={(e) => setCliente(e.target.value)} options={clientes} />
        <Select value={garantia} onChange={(e) => setGarantia(e.target.value)} options={["Todas", "Vigente", "Por vencer", "Vencida"]} />
      </div>
      {movil ? (
        <div>
          {!filas.length && <p style={{ color: C.g500, fontSize: 13 }}>No hay equipos con este filtro.</p>}
          {filas.slice(0, 150).map((e) => {
            const v = garantiaVence(e);
            const p = prevPorEquipo.get(e.id) || {};
            const n = Math.max(e.mantenimientos_ofrecidos || 0, Object.keys(p).length);
            return (
              <MCard key={e.id} onClick={() => setAbrir(e)}>
                <div style={{ fontWeight: 700, color: C.g900 }}>{e.tipo}</div>
                <div style={{ color: C.g700 }}>{e.marca} {e.modelo} · <span style={{ fontFamily: "monospace" }}>{e.serie || "—"}</span></div>
                <div style={{ color: C.g700, marginTop: 2 }}>{e.cliente}</div>
                <div style={{ fontSize: 12, color: v && v < hoy() ? C.danger : C.g500, marginTop: 2 }}>Garantía {e.garantia_meses || 0} meses{v ? `, vence ${fmtFecha(v)}` : ""}</div>
                {n > 0 && (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 6, marginTop: 8 }}>
                    {Array.from({ length: Math.min(n, 4) }, (_, i) => i + 1).map((k) => (
                      <div key={k} style={{ background: "#F7F9FC", borderRadius: 8, padding: "6px 8px" }}>
                        <div style={{ fontSize: 10, color: C.g500, fontWeight: 700 }}>{k}.º MANTENIMIENTO</div>
                        {celdaMant(p[k], tecById)}
                      </div>
                    ))}
                  </div>
                )}
              </MCard>
            );
          })}
        </div>
      ) : (
      <Table head={["Equipo", "Serie", "Cliente", "Garantía", "1.º mant.", "2.º mant.", "3.º mant.", "4.º mant."]} empty={filas.length ? null : "No hay equipos con este filtro."}>
        {filas.slice(0, 400).map((e) => {
          const v = garantiaVence(e);
          const p = prevPorEquipo.get(e.id) || {};
          return (
            <tr key={e.id} onClick={() => setAbrir(e)} style={{ cursor: "pointer" }}>
              <Td><b>{e.tipo}</b><div style={{ fontSize: 11, color: C.g500 }}>{e.marca} {e.modelo}</div></Td>
              <Td style={{ fontFamily: "monospace", fontSize: 12 }}>{e.serie || "—"}</Td>
              <Td>{e.cliente}<div style={{ fontSize: 11, color: C.g500 }}>{e.telefono}</div></Td>
              <Td style={{ fontSize: 12 }}>{e.garantia_meses ? `${e.garantia_meses} meses` : "—"}<div style={{ fontSize: 11, color: v && v < hoy() ? C.danger : C.g500 }}>{v ? `vence ${fmtFecha(v)}` : ""}</div><div style={{ fontSize: 11, color: C.g500 }}>{e.mantenimientos_ofrecidos || 0} mant. · {e.cobertura}</div></Td>
              {[1, 2, 3, 4].map((k) => <Td key={k}>{k <= Math.max(e.mantenimientos_ofrecidos || 0, Object.keys(p).length) ? celdaMant(p[k], tecById) : <span style={{ color: C.g300 }}>·</span>}</Td>)}
            </tr>
          );
        })}
      </Table>
      )}
      {filas.length > (movil ? 150 : 400) && <p style={{ fontSize: 12, color: C.g500 }}>Se muestran {movil ? 150 : 400} de {filas.length}. Usa la búsqueda para acotar.</p>}
      {abrir && <EquipoModal equipo={abrir} onClose={() => setAbrir(null)} />}
    </Page>
  );
}
