// Aviso diario de mantenimientos a 15 días (correo y WhatsApp).
// Se ejecuta una vez al día con pg_cron (ver la migración). Cada servicio se avisa una sola vez
// por canal y persona, cuando entra en la ventana de 15 días (o si ya está vencido y nunca se avisó).
//
// Secretos necesarios en Supabase (Edge Functions > Secrets). Ninguno va en el código:
//   CRON_SECRET          texto largo para que solo el cron pueda llamar a la función
//   RESEND_API_KEY       (correo) llave de Resend u otro proveedor
//   AVISOS_FROM          (correo) remitente verificado, p. ej. avisos@equimed.com.gt
//   WHATSAPP_TOKEN       (WhatsApp) token de la API de WhatsApp Cloud de Meta
//   WHATSAPP_PHONE_ID    (WhatsApp) id del número emisor
//   WHATSAPP_TEMPLATE    (WhatsApp) plantilla aprobada por Meta con 1 parámetro de texto
// Si faltan las llaves de un canal, ese canal se omite y se registra en la respuesta.
import { createClient } from "npm:@supabase/supabase-js@2";

const DIAS = 15;
const env = (k: string) => Deno.env.get(k) ?? "";

const isoGT = (d: Date) => new Date(d.getTime() - 6 * 3600 * 1000).toISOString().slice(0, 10); // hora de Guatemala
const sumarDias = (s: string, n: number) => {
  const d = new Date(`${s}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const fmt = (s: string) => new Date(`${s}T12:00:00Z`).toLocaleDateString("es-GT", { day: "2-digit", month: "short" });

Deno.serve(async (req) => {
  if (!env("CRON_SECRET") || req.headers.get("Authorization") !== `Bearer ${env("CRON_SECRET")}`) {
    return new Response("No autorizado", { status: 401 });
  }
  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
  const hoy = isoGT(new Date());
  const limite = sumarDias(hoy, DIAS);

  const { data: servicios, error } = await db
    .from("eq_servicios")
    .select("id, tipo, numero, fecha_programada, estado, equipo:eq_equipos(tipo, marca, modelo, serie, cliente), tecnico:eq_tecnicos(nombre)")
    .in("estado", ["Pendiente", "Programado"])
    .lte("fecha_programada", limite)
    .eq("demo", false);
  if (error) return new Response(error.message, { status: 500 });

  const { data: destinatarios } = await db.from("eq_destinatarios").select("*").eq("activo", true);
  const { data: enviados } = await db.from("eq_avisos").select("servicio_id, canal, destinatario");
  const ya = new Set((enviados ?? []).map((a) => `${a.servicio_id}|${a.canal}|${a.destinatario}`));

  const linea = (s: any) =>
    `• ${fmt(s.fecha_programada)}${s.fecha_programada < hoy ? " (VENCIDO)" : ""} · ${s.equipo?.cliente} · ${s.equipo?.tipo} ${s.equipo?.marca} (serie ${s.equipo?.serie || "—"}) · ${s.tipo}${s.numero ? ` ${s.numero}` : ""} · ${s.tecnico?.nombre ?? "sin técnico"}`;

  const resultado: Record<string, unknown>[] = [];
  for (const d of destinatarios ?? []) {
    for (const canal of ["correo", "whatsapp"] as const) {
      const destino = canal === "correo" ? d.correo : d.whatsapp;
      if (!destino) continue;
      const nuevos = (servicios ?? []).filter((s) => !ya.has(`${s.id}|${canal}|${destino}`));
      if (!nuevos.length) continue;
      const texto = [`EQUIMED · Mantenimientos en los próximos ${DIAS} días`, ...nuevos.map(linea)].join("\n");
      let ok = false;
      let detalle = "";
      try {
        if (canal === "correo") {
          if (!env("RESEND_API_KEY") || !env("AVISOS_FROM")) { detalle = "Falta configurar el correo"; }
          else {
            const r = await fetch("https://api.resend.com/emails", {
              method: "POST",
              headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
              body: JSON.stringify({ from: env("AVISOS_FROM"), to: destino, subject: `Equimed · ${nuevos.length} mantenimientos próximos`, text: texto }),
            });
            ok = r.ok; detalle = ok ? "" : await r.text();
          }
        } else {
          if (!env("WHATSAPP_TOKEN") || !env("WHATSAPP_PHONE_ID") || !env("WHATSAPP_TEMPLATE")) { detalle = "Falta configurar WhatsApp"; }
          else {
            let num = String(destino).replace(/\D/g, "");
            if (num.length === 8) num = `502${num}`;
            const r = await fetch(`https://graph.facebook.com/v21.0/${env("WHATSAPP_PHONE_ID")}/messages`, {
              method: "POST",
              headers: { Authorization: `Bearer ${env("WHATSAPP_TOKEN")}`, "Content-Type": "application/json" },
              body: JSON.stringify({
                messaging_product: "whatsapp", to: num, type: "template",
                template: { name: env("WHATSAPP_TEMPLATE"), language: { code: "es" },
                  components: [{ type: "body", parameters: [{ type: "text", text: nuevos.map(linea).join(" | ").slice(0, 1000) }] }] },
              }),
            });
            ok = r.ok; detalle = ok ? "" : await r.text();
          }
        }
      } catch (e) { detalle = String(e); }
      if (ok) {
        await db.from("eq_avisos").insert(nuevos.map((s) => ({ servicio_id: s.id, canal, destinatario: destino, estado: "enviado" })));
      }
      resultado.push({ destinatario: d.nombre, canal, servicios: nuevos.length, ok, detalle });
    }
  }
  return Response.json({ hoy, resultado });
});
