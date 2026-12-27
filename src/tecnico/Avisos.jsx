import { useMemo, useState } from "react";
import { C, DIAS_AVISO } from "./theme.js";
import { useTecnico } from "./store.jsx";
import { Page, Btn, Badge, Card, Modal, Field, Input, Select, Table, Td, grid } from "./ui.jsx";
import { fmtFecha } from "./logic.js";
import { ServicioModal } from "./Servicios.jsx";

export function textoResumen(avisos, tecnicos) {
  const tec = (id) => tecnicos.find((x) => x.id === id)?.nombre || "sin técnico";
  const lineas = avisos.filter((a) => a.servicio).map(({ servicio: s, equipo: e, dias }) =>
    `• ${fmtFecha(s.fecha_programada)}${dias < 0 ? " (VENCIDO)" : ""} · ${e?.cliente || ""} · ${e?.tipo || ""} ${e?.marca || ""} ${e?.modelo || ""} (serie ${e?.serie || "—"}) · ${s.tipo}${s.numero ? ` ${s.numero}` : ""} · ${tec(s.tecnico_id)}`);
  const gar = avisos.filter((a) => a.clase === "garantia").map(({ equipo: e, fecha }) => `• ${e.cliente} · ${e.tipo} ${e.marca} (serie ${e.serie || "—"}) · garantía vence ${fmtFecha(fecha)}`);
  return [
    `EQUIMED · Mantenimientos en los próximos ${DIAS_AVISO} días`,
    ...(lineas.length ? lineas : ["Sin mantenimientos próximos."]),
    ...(gar.length ? ["", "Garantías por vencer:", ...gar] : []),
  ].join("\n");
}

const soloDigitos = (t) => {
  const d = String(t || "").replace(/\D/g, "");
  return d.length === 8 ? `502${d}` : d; // número de Guatemala sin código de país
};

function DestinatarioModal({ d, onClose }) {
  const t = useTecnico();
  const [f, setF] = useState({ nombre: "", correo: "", whatsapp: "", activo: true, ...d });
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Modal title={f.id ? f.nombre : "Nueva persona que recibe avisos"} width={480} onClose={onClose}
      footer={<><Btn kind="ghost" onClick={onClose}>Cancelar</Btn><Btn disabled={!f.nombre} onClick={async () => { await t.guardarDestinatario(f); onClose(); }}>Guardar</Btn></>}>
      <div style={grid(2)}>
        <Field label="Nombre" span={2}><Input value={f.nombre} onChange={(e) => set("nombre", e.target.value)} /></Field>
        <Field label="Correo"><Input type="email" value={f.correo} onChange={(e) => set("correo", e.target.value)} /></Field>
        <Field label="WhatsApp"><Input value={f.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} placeholder="5555 5555" /></Field>
        <Field label="Recibe avisos" span={2}><Select value={f.activo === false ? "no" : "si"} onChange={(e) => set("activo", e.target.value === "si")} options={[{ value: "si", label: "Sí" }, { value: "no", label: "No" }]} /></Field>
      </div>
    </Modal>
  );
}

export default function Avisos() {
  const t = useTecnico();
  const [ver, setVer] = useState(null);
  const [dest, setDest] = useState(null);
  const texto = useMemo(() => textoResumen(t.avisosActivos, t.tecnicos), [t.avisosActivos, t.tecnicos]);
  const vencidos = t.avisosActivos.filter((a) => a.clase === "vencido");
  const proximos = t.avisosActivos.filter((a) => a.clase === "proximo");
  const garantias = t.avisosActivos.filter((a) => a.clase === "garantia");

  const fila = (a) => (
    <tr key={a.servicio?.id || a.equipo.id} onClick={() => a.servicio && setVer(a.servicio)} style={{ cursor: a.servicio ? "pointer" : "default" }}>
      <Td style={{ whiteSpace: "nowrap" }}>{fmtFecha(a.servicio?.fecha_programada || a.fecha)}</Td>
      <Td><b>{a.dias < 0 ? `Hace ${-a.dias} días` : a.dias === 0 ? "Hoy" : `En ${a.dias} días`}</b></Td>
      <Td>{a.equipo?.cliente}</Td>
      <Td>{a.equipo?.tipo} {a.equipo?.marca}<div style={{ fontSize: 11, color: C.g500 }}>Serie {a.equipo?.serie || "—"}</div></Td>
      <Td>{a.servicio ? `${a.servicio.tipo}${a.servicio.numero ? ` ${a.servicio.numero}` : ""}` : "Fin de garantía"}</Td>
      <Td>{a.servicio ? t.tecnicos.find((x) => x.id === a.servicio.tecnico_id)?.nombre || <span style={{ color: C.danger }}>Sin técnico</span> : "—"}</Td>
    </tr>
  );

  return (
    <Page title="Avisos" subtitle={`Mantenimientos a ${DIAS_AVISO} días o menos, vencidos y garantías por vencer`}>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1.6fr) minmax(280px,1fr)", gap: 18, alignItems: "start" }}>
        <div style={{ display: "grid", gap: 18 }}>
          <Card title={<>Vencidos <Badge text={String(vencidos.length)} tone="Vencido" /></>} pad={0}>
            <Table head={["Fecha", "Cuándo", "Hospital", "Equipo", "Servicio", "Técnico"]} empty={vencidos.length ? null : "Nada vencido."}>{vencidos.map(fila)}</Table>
          </Card>
          <Card title={<>Próximos {DIAS_AVISO} días <Badge text={String(proximos.length)} tone="Próximo" /></>} pad={0}>
            <Table head={["Fecha", "Cuándo", "Hospital", "Equipo", "Servicio", "Técnico"]} empty={proximos.length ? null : "Nada en los próximos días."}>{proximos.map(fila)}</Table>
          </Card>
          <Card title={<>Garantías que vencen en 30 días <Badge text={String(garantias.length)} /></>} pad={0}>
            <Table head={["Vence", "Cuándo", "Hospital", "Equipo", "", ""]} empty={garantias.length ? null : "Ninguna garantía por vencer."}>{garantias.map(fila)}</Table>
          </Card>
        </div>

        <div style={{ display: "grid", gap: 18 }}>
          <Card title="Quién recibe los avisos" right={<Btn small onClick={() => setDest({})}>+ Agregar</Btn>}>
            {!t.destinatarios.length && <p style={{ margin: 0, fontSize: 13, color: C.g500 }}>Agrega tu nombre y el de las auxiliares con correo y WhatsApp.</p>}
            {t.destinatarios.map((d) => (
              <div key={d.id} style={{ display: "flex", gap: 8, alignItems: "center", padding: "8px 0", borderBottom: `1px solid ${C.g100}`, fontSize: 13 }}>
                <span style={{ flex: 1, cursor: "pointer" }} onClick={() => setDest(d)}>
                  <b>{d.nombre}</b>{d.activo === false && <span style={{ color: C.g500 }}> (pausado)</span>}
                  <div style={{ fontSize: 11, color: C.g500 }}>{[d.correo, d.whatsapp].filter(Boolean).join(" · ")}</div>
                </span>
                {d.whatsapp && <a href={`https://wa.me/${soloDigitos(d.whatsapp)}?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer"><Btn small kind="accent">WhatsApp</Btn></a>}
                {d.correo && <a href={`mailto:${d.correo}?subject=${encodeURIComponent("Equimed · Mantenimientos próximos")}&body=${encodeURIComponent(texto)}`}><Btn small kind="ghost">Correo</Btn></a>}
              </div>
            ))}
            <p style={{ fontSize: 11, color: C.g500, marginBottom: 0 }}>
              Los botones abren tu WhatsApp o tu correo con el resumen listo para enviar. El envío automático diario se activa al conectar la base de datos y un servicio de envío (ver guía en el repositorio).
            </p>
          </Card>
          <Card title="Resumen que se envía" right={<Btn small kind="ghost" onClick={() => navigator.clipboard?.writeText(texto)}>Copiar</Btn>}>
            <pre style={{ margin: 0, whiteSpace: "pre-wrap", fontSize: 11, color: C.g700, fontFamily: "inherit", maxHeight: 320, overflowY: "auto" }}>{texto}</pre>
          </Card>
        </div>
      </div>
      {ver && <ServicioModal servicio={ver} onClose={() => setVer(null)} />}
      {dest && <DestinatarioModal d={dest} onClose={() => setDest(null)} />}
    </Page>
  );
}
