import { useState } from "react";
import { C } from "./theme.js";
import { useTecnico } from "./store.jsx";
import { Page, Btn, Card, Table, Td } from "./ui.jsx";
// La librería de Excel se carga solo al usar esta pantalla, para que la plataforma abra rápido.
const excel = () => import("./importExcel.js");
const NOMBRES_CAMPOS = {
  tipo: "Tipo de equipo", marca: "Marca", modelo: "Modelo", serie: "Número de serie", cliente: "Cliente",
  direccion: "Dirección", telefono: "Teléfono de contacto", garantia: "Tiempo de garantía",
  ofrecidos: "Mantenimientos ofrecidos", fecha_entrega: "Fecha de venta/entrega",
};

export default function Importar() {
  const t = useTecnico();
  const [lectura, setLectura] = useState(null);
  const [plan, setPlan] = useState(null);
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const demo = t.equipos.filter((e) => e.demo).length;

  const elegir = async (file) => {
    if (!file) return;
    setMsg(""); setOcupado(true);
    try {
      const { leerExcel, prepararImportacion } = await excel();
      const l = await leerExcel(file);
      setLectura(l);
      setPlan(prepararImportacion(l, t));
    } catch (e) {
      setMsg(`No pude leer el archivo: ${e.message}`);
    } finally { setOcupado(false); }
  };

  const confirmar = async () => {
    setOcupado(true);
    try {
      await t.importar(plan);
      setMsg(`Listo: ${plan.equipos.length} equipos (${plan.actualizados} actualizados por número de serie), ${plan.servicios.length} mantenimientos y ${plan.nuevosTecnicos.length} técnicos nuevos.`);
      setLectura(null); setPlan(null);
    } finally { setOcupado(false); }
  };

  const campos = lectura ? Object.keys(NOMBRES_CAMPOS) : [];
  const mants = lectura ? Object.keys(lectura.mapa).filter((k) => /^m\d_/.test(k)).sort() : [];

  return (
    <Page title="Importar Excel" subtitle="Carga la base de equipos vendidos con sus mantenimientos">
      <div className="eq-split" style={{ display: "grid", gridTemplateColumns: "minmax(0,1.5fr) minmax(260px,1fr)", gap: 18, alignItems: "start" }}>
        <Card title="1. Elige el archivo">
          <p style={{ marginTop: 0, fontSize: 13, color: C.g700 }}>
            Excel (.xlsx) o CSV. Reconozco las columnas por su nombre: tipo de equipo, marca, modelo, número de serie, cliente, dirección,
            teléfono, tiempo de garantía, mantenimientos ofrecidos, fecha de venta y, por cada mantenimiento (1.º a 4.º), fecha, técnico y hoja de servicio.
            Si un equipo ya existe con el mismo número de serie, se actualiza en lugar de duplicarse.
          </p>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <input type="file" accept=".xlsx,.xls,.csv" disabled={ocupado} onChange={(e) => elegir(e.target.files[0])} />
            <Btn kind="ghost" small onClick={async () => (await excel()).descargarPlantilla()}>Descargar plantilla</Btn>
          </div>
          {msg && <p style={{ fontSize: 13, color: msg.startsWith("Listo") ? C.success : C.danger }}>{msg}</p>}
        </Card>

        <Card title="Datos de prueba">
          <p style={{ marginTop: 0, fontSize: 13, color: C.g700 }}>
            {demo ? `Hay ${demo} equipos de prueba para ver cómo funciona. Al cargar tu Excel puedes quitarlos; solo se quitan los marcados como prueba.` : "No hay datos de prueba cargados."}
          </p>
          {demo ? (
            <Btn kind="danger" small disabled={ocupado} onClick={async () => {
              if (window.confirm(`¿Quitar los ${demo} equipos de prueba, sus servicios y los 13 técnicos de prueba? Tus datos reales no se tocan.`)) await t.quitarDatosPrueba();
            }}>Quitar datos de prueba</Btn>
          ) : <Btn kind="ghost" small onClick={t.cargarDatosPrueba}>Cargar datos de prueba</Btn>}
        </Card>
      </div>

      {lectura && plan && (
        <Card title={`2. Revisa antes de importar · hoja "${lectura.hoja}"`} style={{ marginTop: 18 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(220px,1fr))", gap: 6, marginBottom: 14 }}>
            {campos.map((k) => (
              <div key={k} style={{ fontSize: 12 }}>
                <span style={{ color: lectura.mapa[k] === undefined ? C.danger : C.success }}>{lectura.mapa[k] === undefined ? "✗" : "✓"}</span>{" "}
                {NOMBRES_CAMPOS[k]}: <b>{lectura.mapa[k] === undefined ? "no encontrada" : lectura.headers[lectura.mapa[k]]}</b>
              </div>
            ))}
            {mants.map((k) => (
              <div key={k} style={{ fontSize: 12 }}><span style={{ color: C.success }}>✓</span> {`Mant. ${k[1]} ${k.slice(3)}`}: <b>{lectura.headers[lectura.mapa[k]]}</b></div>
            ))}
          </div>
          <p style={{ fontSize: 13, color: C.g700 }}>
            Se van a cargar <b>{plan.equipos.length}</b> equipos ({plan.actualizados} ya existían), <b>{plan.servicios.length}</b> mantenimientos y <b>{plan.nuevosTecnicos.length}</b> técnicos nuevos
            {plan.nuevosTecnicos.length ? ` (${plan.nuevosTecnicos.map((x) => x.nombre).join(", ")})` : ""}.
            Las fechas de mantenimiento que ya pasaron se marcan como realizadas; las que faltan se calculan con la garantía.
          </p>
          {plan.avisos.length > 0 && <ul style={{ fontSize: 12, color: C.warning }}>{plan.avisos.slice(0, 8).map((a) => <li key={a}>{a}</li>)}{plan.avisos.length > 8 && <li>y {plan.avisos.length - 8} más</li>}</ul>}
          <Table head={["Tipo", "Marca", "Modelo", "Serie", "Cliente", "Garantía", "Mant.", "Fecha venta"]}>
            {plan.equipos.slice(0, 8).map((e) => (
              <tr key={e.id}><Td>{e.tipo}</Td><Td>{e.marca}</Td><Td>{e.modelo}</Td><Td>{e.serie}</Td><Td>{e.cliente}</Td><Td>{e.garantia_meses} m</Td><Td>{e.mantenimientos_ofrecidos}</Td><Td>{e.fecha_entrega || "—"}</Td></tr>
            ))}
          </Table>
          <div style={{ display: "flex", gap: 8, marginTop: 14, justifyContent: "flex-end" }}>
            <Btn kind="ghost" onClick={() => { setLectura(null); setPlan(null); }}>Cancelar</Btn>
            <Btn onClick={confirmar} disabled={ocupado || !plan.equipos.length}>Importar {plan.equipos.length} equipos</Btn>
          </div>
        </Card>
      )}
    </Page>
  );
}
