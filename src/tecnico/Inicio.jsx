import { useMemo, useState } from "react";
import { C } from "./theme.js";
import { useTecnico } from "./store.jsx";
import { Page, Card, Stat, Badge, Btn, grid, useIsMobile } from "./ui.jsx";
import { pendientesPorHospital, disponibilidad, hoy, addDays, fmtFecha, garantiaVence, diffDays } from "./logic.js";
import { ServicioModal } from "./Servicios.jsx";

// Pantalla de inicio: pendientes por hospital y, al lado, disponibilidad de los técnicos.
export default function Inicio({ irA }) {
  const t = useTecnico();
  const [fecha, setFecha] = useState(hoy());
  const [abierto, setAbierto] = useState(null);
  const [editar, setEditar] = useState(null);
  const movil = useIsMobile();

  const grupos = useMemo(() => pendientesPorHospital(t.equipos, t.servicios), [t.equipos, t.servicios]);
  const disp = useMemo(() => disponibilidad(t.tecnicos, t.servicios, t.ausencias, fecha), [t.tecnicos, t.servicios, t.ausencias, fecha]);

  const vencidos = grupos.reduce((a, g) => a + g.vencidos, 0);
  const proximos = grupos.reduce((a, g) => a + g.proximos, 0);
  const sinTecnico = grupos.reduce((a, g) => a + g.sinTecnico, 0);
  const garantias = t.equipos.filter((e) => { const v = garantiaVence(e); return v && diffDays(v, hoy()) >= 0 && diffDays(v, hoy()) <= 30; }).length;
  const libres = disp.filter((d) => d.estado === "Libre").length;

  return (
    <Page title="Inicio técnico" subtitle={`Hoy, ${fmtFecha(hoy())}`}>
      <div className="eq-grid eq-stats" style={{ ...grid(5), marginBottom: 18 }}>
        <Stat label="Vencidos" value={vencidos} color={C.danger} hint="Servicios con fecha pasada" onClick={() => irA("tec-servicios", { filtro: "Vencido" })} />
        <Stat label="Próximos 15 días" value={proximos} color={C.warning} hint="Coordinar ya" onClick={() => irA("tec-servicios", { filtro: "Próximo" })} />
        <Stat label="Sin técnico" value={sinTecnico} color={C.primary} hint="Pendientes sin asignar" onClick={() => irA("tec-servicios", { filtro: "sin-tecnico" })} />
        <Stat label="Garantías por vencer" value={garantias} color="#6A1B9A" hint="En los próximos 30 días" onClick={() => irA("tec-avisos")} />
        <Stat label="Técnicos libres" value={`${libres}/${disp.length}`} color={C.success} hint={fecha === hoy() ? "Hoy" : fmtFecha(fecha)} onClick={() => irA("tec-agenda")} />
      </div>

      <div className="eq-split" style={{ display: "grid", gridTemplateColumns: "minmax(0,1.7fr) minmax(280px,1fr)", gap: 18, alignItems: "start" }}>
        <Card title="Pendientes por hospital" right={<span style={{ fontSize: 12, color: C.g500 }}>{grupos.length} hospitales</span>} pad={0}>
          {grupos.length === 0 && <div style={{ padding: 24, color: C.g500, fontSize: 13 }}>No hay pendientes.</div>}
          {grupos.map((g) => (
            <div key={g.cliente} style={{ borderBottom: `1px solid ${C.g200}` }}>
              <button onClick={() => setAbierto(abierto === g.cliente ? null : g.cliente)}
                style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", padding: movil ? "12px 14px" : "12px 18px", border: "none", background: abierto === g.cliente ? C.g100 : "white", cursor: "pointer", textAlign: "left" }}>
                <span style={{ flex: movil ? "1 1 100%" : 1, fontWeight: 600, fontSize: 13, color: C.g900 }}>{g.cliente}</span>
                {g.vencidos > 0 && <Badge text={`${g.vencidos} vencidos`} tone="Vencido" />}
                {g.proximos > 0 && <Badge text={`${g.proximos} próximos`} tone="Próximo" />}
                <span style={{ fontSize: 12, color: C.g500, minWidth: 70, textAlign: "right" }}>{g.total} pendientes</span>
                <span style={{ color: C.g500 }}>{abierto === g.cliente ? "▾" : "▸"}</span>
              </button>
              {abierto === g.cliente && (
                <div style={{ padding: "0 18px 12px" }}>
                  {g.items.map(({ servicio: s, equipo: e, estado }) => {
                    const tec = t.tecnicos.find((x) => x.id === s.tecnico_id);
                    return (
                      <div key={s.id} onClick={() => setEditar(s)} style={{ display: "grid", gridTemplateColumns: movil ? "1fr auto" : "100px 1fr 150px 90px", gap: movil ? 4 : 10, alignItems: "center", padding: "8px 0", borderTop: `1px solid ${C.g100}`, fontSize: 12, cursor: "pointer" }}>
                        {!movil && <span style={{ color: C.g700 }}>{fmtFecha(s.fecha_programada)}</span>}
                        {movil && <span style={{ color: C.g700, fontWeight: 600 }}>{fmtFecha(s.fecha_programada)}</span>}
                        {movil && <Badge text={estado} />}
                        <span style={movil ? { gridColumn: "span 2" } : undefined}><b>{e ? `${e.tipo} ${e.marca}` : "Equipo"}</b> · {s.tipo}{s.numero ? ` ${s.numero}` : ""}<br /><span style={{ color: C.g500 }}>Serie {e?.serie || "—"}</span></span>
                        <span style={{ color: tec ? C.g900 : C.danger, ...(movil ? { gridColumn: "span 2" } : {}) }}>{tec ? tec.nombre : "Sin técnico"}</span>
                        {!movil && <Badge text={estado} />}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </Card>

        <Card title="Disponibilidad de técnicos"
          right={<div style={{ display: "flex", gap: 4 }}>
            <Btn small kind="ghost" onClick={() => setFecha(addDays(fecha, -1))}>‹</Btn>
            <Btn small kind={fecha === hoy() ? "primary" : "ghost"} onClick={() => setFecha(hoy())}>Hoy</Btn>
            <Btn small kind="ghost" onClick={() => setFecha(addDays(fecha, 1))}>›</Btn>
          </div>} pad={0}>
          <div style={{ padding: "8px 18px", fontSize: 12, color: C.g500, borderBottom: `1px solid ${C.g200}` }}>{fmtFecha(fecha)}</div>
          {disp.map((d) => (
            <div key={d.tecnico.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 18px", borderBottom: `1px solid ${C.g100}` }}>
              <div style={{ width: 30, height: 30, borderRadius: "50%", background: d.estado === "Libre" ? C.success : d.estado === "Ocupado" ? C.warning : C.g300, color: "white", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700 }}>
                {d.tecnico.nombre.replace(/[^A-Za-zÁÉÍÓÚÑ0-9]/g, "").slice(0, 2).toUpperCase()}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: C.g900, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.tecnico.nombre}</div>
                <div style={{ fontSize: 11, color: C.g500 }}>
                  {d.estado === "Ausente" ? d.ausencia?.motivo || "Ausente" :
                    d.estado === "Ocupado" ? d.servicios.map((s) => t.equipos.find((e) => e.id === s.equipo_id)?.cliente).filter(Boolean).join(", ") :
                      d.tecnico.especialidad || "Disponible"}
                </div>
              </div>
              <Badge text={d.estado === "Ocupado" ? `Ocupado (${d.servicios.length})` : d.estado} tone={d.estado} />
            </div>
          ))}
          {disp.length === 0 && <div style={{ padding: 18, fontSize: 13, color: C.g500 }}>Agrega a los técnicos en la sección Técnicos.</div>}
        </Card>
      </div>
      {editar && <ServicioModal servicio={editar} onClose={() => setEditar(null)} />}
    </Page>
  );
}
