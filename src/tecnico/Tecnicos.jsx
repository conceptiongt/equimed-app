import { useState } from "react";
import { C } from "./theme.js";
import { useTecnico } from "./store.jsx";
import { Page, Btn, Badge, Modal, Field, Input, Select, Table, Td, Card, grid, useIsMobile, MCard } from "./ui.jsx";
import { fmtFecha, hoy, cerrado } from "./logic.js";
import { AusenciaModal } from "./Agenda.jsx";

function TecnicoModal({ tecnico, onClose }) {
  const t = useTecnico();
  const [f, setF] = useState({ nombre: "", telefono: "", correo: "", especialidad: "", activo: true, demo: false, ...tecnico });
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Modal title={f.id ? f.nombre : "Nuevo técnico"} width={520} onClose={onClose}
      footer={<><Btn kind="ghost" onClick={onClose}>Cancelar</Btn><Btn disabled={!f.nombre.trim()} onClick={async () => { await t.guardarTecnico(f); onClose(); }}>Guardar</Btn></>}>
      <div className="eq-grid" style={grid(2)}>
        <Field label="Nombre" span={2}><Input value={f.nombre} onChange={(e) => set("nombre", e.target.value)} /></Field>
        <Field label="Teléfono / WhatsApp"><Input value={f.telefono} onChange={(e) => set("telefono", e.target.value)} /></Field>
        <Field label="Correo"><Input type="email" value={f.correo} onChange={(e) => set("correo", e.target.value)} /></Field>
        <Field label="Especialidad"><Input value={f.especialidad} onChange={(e) => set("especialidad", e.target.value)} placeholder="Biomédico, imagenología…" /></Field>
        <Field label="Estado"><Select value={f.activo === false ? "no" : "si"} onChange={(e) => set("activo", e.target.value === "si")} options={[{ value: "si", label: "Activo" }, { value: "no", label: "Inactivo (no aparece en la agenda)" }]} /></Field>
      </div>
    </Modal>
  );
}

export default function Tecnicos() {
  const t = useTecnico();
  const [editar, setEditar] = useState(null);
  const [aus, setAus] = useState(false);
  const movil = useIsMobile();
  const proximasAus = t.ausencias.filter((a) => (a.hasta || a.desde) >= hoy()).sort((a, b) => a.desde.localeCompare(b.desde));
  const carga = (id) => t.servicios.filter((s) => s.tecnico_id === id && !cerrado(s)).length;
  const hechos = (id) => t.servicios.filter((s) => s.tecnico_id === id && s.estado === "Realizado").length;

  return (
    <Page title="Técnicos" subtitle={`${t.tecnicos.filter((x) => x.activo !== false).length} técnicos activos`}
      actions={<><Btn kind="ghost" onClick={() => setAus(true)}>Registrar ausencia</Btn><Btn onClick={() => setEditar({})}>+ Nuevo técnico</Btn></>}>
      {movil ? t.tecnicos.slice().sort((a, b) => a.nombre.localeCompare(b.nombre)).map((x) => (
        <MCard key={x.id} onClick={() => setEditar(x)}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><b>{x.nombre}</b><Badge text={x.activo === false ? "Inactivo" : "Activo"} tone={x.activo === false ? "Cancelado" : "Libre"} /></div>
          <div style={{ color: C.g700 }}>{x.especialidad || "—"}{x.telefono ? ` · ${x.telefono}` : ""}</div>
          <div style={{ fontSize: 12, color: C.g500, marginTop: 2 }}>{carga(x.id)} pendientes · {hechos(x.id)} hechos</div>
        </MCard>
      )) : (
      <Table head={["Técnico", "Especialidad", "Contacto", "Servicios pendientes", "Servicios hechos", "Estado"]}>
        {t.tecnicos.slice().sort((a, b) => a.nombre.localeCompare(b.nombre)).map((x) => (
          <tr key={x.id} onClick={() => setEditar(x)} style={{ cursor: "pointer" }}>
            <Td><b>{x.nombre}</b></Td>
            <Td>{x.especialidad || "—"}</Td>
            <Td style={{ fontSize: 12 }}>{x.telefono || "—"}<div style={{ color: C.g500 }}>{x.correo}</div></Td>
            <Td>{carga(x.id)}</Td>
            <Td>{hechos(x.id)}</Td>
            <Td><Badge text={x.activo === false ? "Inactivo" : "Activo"} tone={x.activo === false ? "Cancelado" : "Libre"} /></Td>
          </tr>
        ))}
      </Table>
      )}

      <Card title="Ausencias próximas" style={{ marginTop: 18 }}>
        {!proximasAus.length && <div style={{ fontSize: 13, color: C.g500 }}>No hay ausencias registradas.</div>}
        {proximasAus.map((a) => (
          <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", padding: "8px 0", borderBottom: `1px solid ${C.g100}`, fontSize: 13 }}>
            <span style={{ flex: 1 }}><b>{t.tecnicos.find((x) => x.id === a.tecnico_id)?.nombre || "—"}</b> · {a.motivo}</span>
            <span style={{ color: C.g700 }}>{fmtFecha(a.desde)}{a.hasta && a.hasta !== a.desde ? ` al ${fmtFecha(a.hasta)}` : ""}</span>
            <Btn small kind="ghost" onClick={() => { if (window.confirm("¿Quitar esta ausencia?")) t.quitarAusencia(a.id); }}>Quitar</Btn>
          </div>
        ))}
      </Card>
      {editar && <TecnicoModal tecnico={editar} onClose={() => setEditar(null)} />}
      {aus && <AusenciaModal onClose={() => setAus(false)} />}
    </Page>
  );
}
