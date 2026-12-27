import { useMemo, useState } from "react";
import { C } from "./theme.js";
import { useTecnico } from "./store.jsx";
import { Page, Btn, Badge, Modal, Field, Input, Select, grid, useIsMobile, MCard } from "./ui.jsx";
import { hoy, addDays, parseISO, fmtFecha, ausenteEn, cerrado, diffDays, estadoVisible } from "./logic.js";
import { ServicioModal } from "./Servicios.jsx";

const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const lunesDe = (s) => { const d = parseISO(s); const w = (d.getDay() + 6) % 7; return addDays(s, -w); };

function AsignarModal({ tecnico, fecha, onClose }) {
  const t = useTecnico();
  const [sel, setSel] = useState("");
  const abiertos = useMemo(() => t.servicios
    .filter((s) => !cerrado(s) && !s.tecnico_id)
    .map((s) => ({ s, e: t.equipos.find((e) => e.id === s.equipo_id) }))
    .sort((a, b) => Math.abs(diffDays(a.s.fecha_programada || fecha, fecha)) - Math.abs(diffDays(b.s.fecha_programada || fecha, fecha)))
    .slice(0, 80), [t.servicios, t.equipos, fecha]);
  const asignar = async () => {
    const s = t.servicios.find((x) => x.id === sel);
    await t.guardarServicio({ ...s, tecnico_id: tecnico.id, fecha_programada: fecha, estado: "Programado" });
    onClose();
  };
  return (
    <Modal title={`Asignar a ${tecnico.nombre} · ${fmtFecha(fecha)}`} onClose={onClose}
      footer={<><Btn kind="ghost" onClick={onClose}>Cancelar</Btn><Btn disabled={!sel} onClick={asignar}>Asignar</Btn></>}>
      {ausenteEn(tecnico.id, fecha, t.ausencias) && <p style={{ color: C.danger, fontSize: 13, marginTop: 0 }}>Ojo: este técnico tiene una ausencia registrada ese día.</p>}
      <p style={{ fontSize: 13, color: C.g700, marginTop: 0 }}>Servicios pendientes sin técnico, los más cercanos a esta fecha primero:</p>
      <div style={{ maxHeight: 380, overflowY: "auto", border: `1px solid ${C.g200}`, borderRadius: 8 }}>
        {abiertos.map(({ s, e }) => (
          <label key={s.id} style={{ display: "flex", gap: 10, padding: "9px 12px", borderBottom: `1px solid ${C.g100}`, cursor: "pointer", background: sel === s.id ? "#E3F2FD" : "white", fontSize: 12, alignItems: "center" }}>
            <input type="radio" checked={sel === s.id} onChange={() => setSel(s.id)} />
            <span style={{ width: 84, flexShrink: 0, color: C.g700 }}>{fmtFecha(s.fecha_programada)}</span>
            <span style={{ flex: 1 }}><b>{e?.cliente}</b> · {e?.tipo} {e?.marca} · {s.tipo}{s.numero ? ` ${s.numero}` : ""}</span>
            <Badge text={estadoVisible(s)} />
          </label>
        ))}
        {!abiertos.length && <div style={{ padding: 16, fontSize: 13, color: C.g500 }}>No hay servicios sin técnico.</div>}
      </div>
    </Modal>
  );
}

export function AusenciaModal({ onClose, tecnicoId }) {
  const t = useTecnico();
  const [f, setF] = useState({ tecnico_id: tecnicoId || t.tecnicos[0]?.id || "", desde: hoy(), hasta: hoy(), motivo: "Vacaciones", demo: false });
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Modal title="Registrar ausencia" width={480} onClose={onClose}
      footer={<><Btn kind="ghost" onClick={onClose}>Cancelar</Btn><Btn disabled={!f.tecnico_id} onClick={async () => { await t.guardarAusencia(f); onClose(); }}>Guardar</Btn></>}>
      <div className="eq-grid" style={grid(2)}>
        <Field label="Técnico" span={2}><Select value={f.tecnico_id} onChange={(e) => set("tecnico_id", e.target.value)} options={t.tecnicos.map((x) => ({ value: x.id, label: x.nombre }))} /></Field>
        <Field label="Desde"><Input type="date" value={f.desde} onChange={(e) => set("desde", e.target.value)} /></Field>
        <Field label="Hasta"><Input type="date" value={f.hasta} onChange={(e) => set("hasta", e.target.value)} /></Field>
        <Field label="Motivo" span={2}><Select value={f.motivo} onChange={(e) => set("motivo", e.target.value)} options={["Vacaciones", "Permiso", "Enfermedad", "Capacitación", "Otro"]} /></Field>
      </div>
    </Modal>
  );
}

export default function Agenda() {
  const t = useTecnico();
  const [lunes, setLunes] = useState(lunesDe(hoy()));
  const [asignar, setAsignar] = useState(null);
  const [ver, setVer] = useState(null);
  const [ausencia, setAusencia] = useState(false);
  const movil = useIsMobile();
  const [dia, setDia] = useState(hoy());
  const dias = Array.from({ length: 7 }, (_, i) => addDays(lunes, i));
  const activos = t.tecnicos.filter((x) => x.activo !== false).sort((a, b) => a.nombre.localeCompare(b.nombre));

  const porCelda = useMemo(() => {
    const m = new Map();
    t.servicios.forEach((s) => {
      if (!s.tecnico_id || s.estado === "Cancelado") return;
      const f = s.fecha_realizada || s.fecha_programada;
      const k = `${s.tecnico_id}|${f}`;
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(s);
    });
    return m;
  }, [t.servicios]);
  const eqById = useMemo(() => new Map(t.equipos.map((e) => [e.id, e])), [t.equipos]);

  const modales = (
    <>
      {asignar && <AsignarModal {...asignar} onClose={() => setAsignar(null)} />}
      {ver && <ServicioModal servicio={ver} onClose={() => setVer(null)} />}
      {ausencia && <AusenciaModal onClose={() => setAusencia(false)} />}
    </>
  );

  // En celular: un día a la vez, con la lista de técnicos.
  if (movil) {
    const semana = Array.from({ length: 7 }, (_, i) => addDays(lunesDe(dia), i));
    return (
      <Page title="Agenda de técnicos" subtitle={fmtFecha(dia)}
        actions={<Btn small onClick={() => setAusencia(true)}>Registrar ausencia</Btn>}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 12 }}>
          <Btn small kind="ghost" onClick={() => setDia(addDays(dia, -7))}>‹</Btn>
          <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 4 }}>
            {semana.map((d, i) => (
              <button key={d} onClick={() => setDia(d)} style={{ border: "none", borderRadius: 10, padding: "6px 0", background: d === dia ? C.primary : d === hoy() ? "#E3F2FD" : "white", color: d === dia ? "white" : C.g900, fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
                {DIAS[i]}<div style={{ fontSize: 15 }}>{parseISO(d).getDate()}</div>
              </button>
            ))}
          </div>
          <Btn small kind="ghost" onClick={() => setDia(addDays(dia, 7))}>›</Btn>
        </div>
        {activos.map((tec) => {
          const aus = ausenteEn(tec.id, dia, t.ausencias);
          const items = porCelda.get(`${tec.id}|${dia}`) || [];
          const estado = aus ? "Ausente" : items.length ? "Ocupado" : "Libre";
          return (
            <MCard key={tec.id} accent={estado === "Libre" ? C.success : estado === "Ocupado" ? C.warning : C.g300}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <div><b>{tec.nombre}</b><div style={{ fontSize: 11, color: C.g500 }}>{aus ? aus.motivo : tec.especialidad}</div></div>
                {estado === "Libre" ? <Btn small onClick={() => setAsignar({ tecnico: tec, fecha: dia })}>Asignar</Btn> : <Badge text={estado} />}
              </div>
              {items.map((s) => {
                const e = eqById.get(s.equipo_id);
                return (
                  <div key={s.id} onClick={() => setVer(s)} style={{ marginTop: 8, background: s.estado === "Realizado" ? "#E8F5E9" : "#FFF4E0", borderRadius: 8, padding: "6px 10px", cursor: "pointer" }}>
                    <div style={{ fontWeight: 600 }}>{e?.cliente}</div>
                    <div style={{ fontSize: 12, color: C.g700 }}>{s.tipo === "Mantenimiento preventivo" ? `Mantenimiento ${s.numero}` : s.tipo} · {e?.tipo} {e?.marca}</div>
                  </div>
                );
              })}
            </MCard>
          );
        })}
        {!activos.length && <p style={{ color: C.g500, fontSize: 13 }}>Agrega a los técnicos en la sección Técnicos.</p>}
        {modales}
      </Page>
    );
  }

  return (
    <Page title="Agenda de técnicos" subtitle="Toca un espacio vacío para asignar un servicio pendiente"
      actions={<>
        <Btn kind="ghost" onClick={() => setLunes(addDays(lunes, -7))}>‹ Semana anterior</Btn>
        <Btn kind="ghost" onClick={() => setLunes(lunesDe(hoy()))}>Esta semana</Btn>
        <Btn kind="ghost" onClick={() => setLunes(addDays(lunes, 7))}>Semana siguiente ›</Btn>
        <Btn onClick={() => setAusencia(true)}>Registrar ausencia</Btn>
      </>}>
      <div style={{ background: "white", border: `1px solid ${C.g200}`, borderRadius: 12, overflowX: "auto" }}>
        <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 900, fontSize: 12 }}>
          <thead>
            <tr style={{ background: C.g100 }}>
              <th style={{ textAlign: "left", padding: "10px 12px", color: C.g700, width: 170 }}>Técnico</th>
              {dias.map((d, i) => (
                <th key={d} style={{ padding: "10px 6px", color: d === hoy() ? C.primary : C.g700, borderLeft: `1px solid ${C.g200}` }}>
                  {DIAS[i]} {parseISO(d).getDate()}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {activos.map((tec) => (
              <tr key={tec.id}>
                <td style={{ padding: "8px 12px", borderTop: `1px solid ${C.g200}`, fontWeight: 600, color: C.g900 }}>
                  {tec.nombre}<div style={{ fontWeight: 400, color: C.g500, fontSize: 11 }}>{tec.especialidad}</div>
                </td>
                {dias.map((d) => {
                  const aus = ausenteEn(tec.id, d, t.ausencias);
                  const items = porCelda.get(`${tec.id}|${d}`) || [];
                  return (
                    <td key={d} onClick={() => !items.length && !aus && setAsignar({ tecnico: tec, fecha: d })}
                      style={{ borderTop: `1px solid ${C.g200}`, borderLeft: `1px solid ${C.g200}`, padding: 4, verticalAlign: "top", height: 54, cursor: items.length || aus ? "default" : "pointer", background: aus ? "repeating-linear-gradient(45deg,#F7F9FC,#F7F9FC 6px,#EEF2F7 6px,#EEF2F7 12px)" : d === hoy() ? "#F5FAFF" : "white" }}>
                      {aus && <div style={{ fontSize: 11, color: C.g500, padding: 4 }}>{aus.motivo}</div>}
                      {items.map((s) => {
                        const e = eqById.get(s.equipo_id);
                        const hecho = s.estado === "Realizado";
                        return (
                          <div key={s.id} onClick={(ev) => { ev.stopPropagation(); setVer(s); }}
                            style={{ background: hecho ? "#E8F5E9" : "#FFF4E0", borderLeft: `3px solid ${hecho ? C.success : C.warning}`, borderRadius: 4, padding: "3px 6px", marginBottom: 3, cursor: "pointer" }}>
                            <div style={{ fontWeight: 600, color: C.g900, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 120 }}>{e?.cliente}</div>
                            <div style={{ color: C.g700 }}>{s.tipo === "Mantenimiento preventivo" ? `Mant. ${s.numero}` : s.tipo}</div>
                          </div>
                        );
                      })}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {!activos.length && <div style={{ padding: 20, color: C.g500, fontSize: 13 }}>Agrega a los técnicos en la sección Técnicos.</div>}
      </div>
      {modales}
    </Page>
  );
}
