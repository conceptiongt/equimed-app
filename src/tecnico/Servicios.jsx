import { useMemo, useState } from "react";
import { C, TIPOS_SERVICIO, ESTADOS_SERVICIO } from "./theme.js";
import { useTecnico } from "./store.jsx";
import { Page, Btn, Badge, Modal, Field, Input, Select, Textarea, Table, Td, grid, useIsMobile, MCard } from "./ui.jsx";
import { estadoVisible, fmtFecha, hoy, ausenteEn, cerrado } from "./logic.js";

export function opcionesTecnico(t, fecha, excluirServicioId) {
  return [{ value: "", label: "Sin asignar" }, ...t.tecnicos.filter((x) => x.activo !== false).map((x) => {
    let nota = "";
    if (fecha) {
      if (ausenteEn(x.id, fecha, t.ausencias)) nota = " · ausente";
      else {
        const n = t.servicios.filter((s) => s.id !== excluirServicioId && s.tecnico_id === x.id && s.estado !== "Cancelado" && (s.fecha_realizada || s.fecha_programada) === fecha).length;
        nota = n ? ` · ocupado (${n})` : " · libre";
      }
    }
    return { value: x.id, label: x.nombre + nota };
  })];
}

export function ServicioModal({ servicio, equipoId, onClose }) {
  const t = useTecnico();
  const nuevo = !servicio?.id;
  const [f, setF] = useState(() => servicio || {
    equipo_id: equipoId || "", tipo: "Reparación", numero: null, fecha_programada: hoy(), fecha_realizada: null,
    tecnico_id: null, estado: "Programado", hoja_servicio: null, hoja_nombre: null, notas: "", demo: false,
  });
  const [archivo, setArchivo] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const equipo = t.equipos.find((e) => e.id === f.equipo_id);

  const guardar = async () => {
    setGuardando(true);
    try {
      const row = { ...f, tecnico_id: f.tecnico_id || null, fecha_realizada: f.estado === "Realizado" ? f.fecha_realizada || hoy() : f.fecha_realizada || null };
      const saved = await t.guardarServicio(row);
      if (archivo) await t.subirHoja(saved, archivo);
      onClose();
    } finally { setGuardando(false); }
  };
  const ver = async () => { const url = await t.verHoja(f.hoja_servicio); if (url) window.open(url, "_blank"); };

  return (
    <Modal title={nuevo ? "Nuevo servicio" : `${f.tipo}${f.numero ? ` ${f.numero}` : ""}`} onClose={onClose}
      footer={<><Btn kind="ghost" onClick={onClose}>Cancelar</Btn><Btn onClick={guardar} disabled={guardando || !f.equipo_id}>{guardando ? "Guardando…" : "Guardar"}</Btn></>}>
      <div className="eq-grid" style={grid(2)}>
        <Field label="Equipo" span={2}>
          {nuevo && !equipoId ? (
            <Select value={f.equipo_id} onChange={(e) => set("equipo_id", e.target.value)}
              options={[{ value: "", label: "Elige el equipo…" }, ...t.equipos.slice().sort((a, b) => (a.cliente || "").localeCompare(b.cliente || "")).map((e) => ({ value: e.id, label: `${e.cliente} · ${e.tipo} ${e.marca} ${e.modelo} · Serie ${e.serie || "—"}` }))]} />
          ) : (
            <div style={{ fontSize: 13, padding: "8px 0", color: C.g900 }}>{equipo ? `${equipo.tipo} ${equipo.marca} ${equipo.modelo} · Serie ${equipo.serie || "—"} · ${equipo.cliente}` : "—"}</div>
          )}
        </Field>
        <Field label="Tipo"><Select value={f.tipo} onChange={(e) => set("tipo", e.target.value)} options={TIPOS_SERVICIO} /></Field>
        <Field label="Estado"><Select value={f.estado} onChange={(e) => set("estado", e.target.value)} options={ESTADOS_SERVICIO} /></Field>
        <Field label="Fecha programada"><Input type="date" value={f.fecha_programada || ""} onChange={(e) => set("fecha_programada", e.target.value)} /></Field>
        <Field label="Técnico asignado">
          <Select value={f.tecnico_id || ""} onChange={(e) => set("tecnico_id", e.target.value)} options={opcionesTecnico(t, f.fecha_programada, f.id)} />
        </Field>
        {f.estado === "Realizado" && <Field label="Fecha en que se hizo"><Input type="date" value={f.fecha_realizada || hoy()} onChange={(e) => set("fecha_realizada", e.target.value)} /></Field>}
        <Field label="Hoja de servicio (escaneo)" span={f.estado === "Realizado" ? 1 : 2}>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <input type="file" accept="application/pdf,image/*" onChange={(e) => setArchivo(e.target.files[0] || null)} style={{ fontSize: 12 }} />
            {f.hoja_servicio && !archivo && <Btn small kind="ghost" onClick={ver}>Ver {f.hoja_nombre || "hoja"}</Btn>}
          </div>
        </Field>
        <Field label="Notas" span={2}><Textarea value={f.notas || ""} onChange={(e) => set("notas", e.target.value)} placeholder="Calendario del hospital, falla reportada, repuestos…" /></Field>
      </div>
    </Modal>
  );
}

export default function Servicios({ params = {} }) {
  const t = useTecnico();
  const [filtro, setFiltro] = useState(params.filtro || "abiertos");
  const [tipo, setTipo] = useState("Todos");
  const [cliente, setCliente] = useState("Todos");
  const [tecnico, setTecnico] = useState("Todos");
  const [q, setQ] = useState("");
  const [editar, setEditar] = useState(null);
  const movil = useIsMobile();

  const eqById = useMemo(() => new Map(t.equipos.map((e) => [e.id, e])), [t.equipos]);
  const tecById = useMemo(() => new Map(t.tecnicos.map((x) => [x.id, x])), [t.tecnicos]);
  const clientes = useMemo(() => ["Todos", ...new Set(t.equipos.map((e) => e.cliente).filter(Boolean))].sort(), [t.equipos]);

  const filas = useMemo(() => t.servicios
    .map((s) => ({ s, e: eqById.get(s.equipo_id), est: estadoVisible(s) }))
    .filter(({ s, e, est }) => {
      if (filtro === "abiertos" && cerrado(s)) return false;
      if (filtro === "sin-tecnico" && (cerrado(s) || s.tecnico_id)) return false;
      if (["Vencido", "Próximo", "Realizado", "Cancelado"].includes(filtro) && est !== filtro) return false;
      if (tipo !== "Todos" && s.tipo !== tipo) return false;
      if (cliente !== "Todos" && e?.cliente !== cliente) return false;
      if (tecnico !== "Todos" && s.tecnico_id !== tecnico) return false;
      if (q) {
        const txt = `${e?.tipo} ${e?.marca} ${e?.modelo} ${e?.serie} ${e?.cliente} ${s.notas}`.toLowerCase();
        if (!txt.includes(q.toLowerCase())) return false;
      }
      return true;
    })
    .sort((a, b) => (a.s.fecha_programada || "9").localeCompare(b.s.fecha_programada || "9") * (filtro === "Realizado" ? -1 : 1)),
  [t.servicios, eqById, filtro, tipo, cliente, tecnico, q]);

  return (
    <Page title="Mantenimientos y servicios" subtitle="Instalaciones, preventivos, reparaciones y garantías"
      actions={<Btn onClick={() => setEditar({})}>+ Nuevo servicio</Btn>}>
      <div style={{ display: "flex", gap: 8, flexWrap: movil ? "nowrap" : "wrap", overflowX: "auto", marginBottom: 14, paddingBottom: 2 }}>
        {[["abiertos", "Abiertos"], ["Vencido", "Vencidos"], ["Próximo", "Próximos 15 días"], ["sin-tecnico", "Sin técnico"], ["Realizado", "Realizados"], ["todos", "Todos"]].map(([id, l]) => (
          <Btn key={id} small kind={filtro === id ? "primary" : "ghost"} onClick={() => setFiltro(id)}>{l}</Btn>
        ))}
      </div>
      <div className="eq-grid" style={{ ...grid(4), marginBottom: 14 }}>
        <Input placeholder="Buscar equipo, serie, hospital…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select value={tipo} onChange={(e) => setTipo(e.target.value)} options={["Todos", ...TIPOS_SERVICIO]} />
        <Select value={cliente} onChange={(e) => setCliente(e.target.value)} options={clientes} />
        <Select value={tecnico} onChange={(e) => setTecnico(e.target.value)} options={[{ value: "Todos", label: "Todos los técnicos" }, ...t.tecnicos.map((x) => ({ value: x.id, label: x.nombre }))]} />
      </div>
      {movil ? (
        <div>
          {!filas.length && <p style={{ color: C.g500, fontSize: 13 }}>No hay servicios con este filtro.</p>}
          {filas.slice(0, 150).map(({ s, e, est }) => (
            <MCard key={s.id} onClick={() => setEditar(s)} accent={est === "Vencido" ? C.danger : est === "Próximo" ? C.warning : est === "Realizado" ? C.success : C.g300}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 4 }}>
                <b>{fmtFecha(s.fecha_realizada || s.fecha_programada)}</b><Badge text={est} />
              </div>
              <div style={{ fontWeight: 600, color: C.g900 }}>{e?.cliente || "—"}</div>
              <div style={{ color: C.g700 }}>{e ? `${e.tipo} ${e.marca} ${e.modelo}` : "—"} · Serie {e?.serie || "—"}</div>
              <div style={{ marginTop: 4, color: C.g700 }}>{s.tipo}{s.numero ? ` ${s.numero}` : ""} · <span style={{ color: s.tecnico_id ? C.g900 : C.danger }}>{tecById.get(s.tecnico_id)?.nombre || "Sin técnico"}</span>{s.hoja_servicio ? " · 📄" : ""}</div>
            </MCard>
          ))}
        </div>
      ) : (
      <Table head={["Fecha", "Hospital", "Equipo", "Servicio", "Técnico", "Hoja", "Estado"]} empty={filas.length ? null : "No hay servicios con este filtro."}>
        {filas.slice(0, 300).map(({ s, e, est }) => (
          <tr key={s.id} onClick={() => setEditar(s)} style={{ cursor: "pointer" }}>
            <Td style={{ whiteSpace: "nowrap" }}>{fmtFecha(s.fecha_realizada || s.fecha_programada)}</Td>
            <Td>{e?.cliente || "—"}</Td>
            <Td>{e ? `${e.tipo} ${e.marca} ${e.modelo}` : "—"}<div style={{ fontSize: 11, color: C.g500 }}>Serie {e?.serie || "—"}</div></Td>
            <Td>{s.tipo}{s.numero ? ` ${s.numero}` : ""}</Td>
            <Td style={{ color: s.tecnico_id ? C.g900 : C.danger }}>{tecById.get(s.tecnico_id)?.nombre || "Sin técnico"}</Td>
            <Td>{s.hoja_servicio ? "📄" : <span style={{ color: C.g300 }}>—</span>}</Td>
            <Td><Badge text={est} /></Td>
          </tr>
        ))}
      </Table>
      )}
      {filas.length > (movil ? 150 : 300) && <p style={{ fontSize: 12, color: C.g500 }}>Se muestran {movil ? 150 : 300} de {filas.length}. Usa los filtros para acotar.</p>}
      {editar && <ServicioModal servicio={editar.id ? editar : null} onClose={() => setEditar(null)} />}
    </Page>
  );
}
