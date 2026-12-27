// Costeo provisional. La estructura final la define Equimed; aquí todo es configurable.
//   costo puesto en Guatemala = costo en moneda × tipo de cambio × (1 + flete + seguro + DAI + aduana + otros)
//   precio sugerido = costo puesto × (1 + margen)
export const PARAM_DEF = { flete_pct: 8, seguro_pct: 1.5, dai_pct: 0, aduana_pct: 3, otros_pct: 2, margen_publico_pct: 35, margen_privado_pct: 25 };

export const tasa = (monedas, id) => Number(monedas.find((m) => m.id === id)?.tipo_cambio) || (id === "GTQ" ? 1 : 0);

export function costeoProducto(p, monedas, param = PARAM_DEF) {
  const tc = tasa(monedas, p.moneda || "USD");
  const base = Number(p.costo || 0) * tc;
  const recargo = ["flete_pct", "seguro_pct", "dai_pct", "aduana_pct", "otros_pct"].reduce((a, k) => a + Number(param[k] || 0), 0) / 100;
  const puesto = base * (1 + recargo);
  return {
    tc, base, puesto,
    sugeridoPublico: puesto * (1 + Number(param.margen_publico_pct || 0) / 100),
    sugeridoPrivado: puesto * (1 + Number(param.margen_privado_pct || 0) / 100),
    margenPublico: p.precio_publico ? (p.precio_publico - puesto) / p.precio_publico : null,
    margenPrivado: p.precio_privado ? (p.precio_privado - puesto) / p.precio_privado : null,
  };
}

// Importación: los gastos reales se reparten entre los productos según su valor.
export function costeoImportacion(imp) {
  const tc = Number(imp.tipo_cambio || 0);
  const items = imp.items || [];
  const valorMoneda = items.reduce((a, it) => a + Number(it.cantidad || 0) * Number(it.costo_unit || 0), 0);
  const g = imp.gastos || {};
  const fleteSeguroGTQ = (Number(g.flete || 0) + Number(g.seguro || 0)) * tc;
  const valorGTQ = valorMoneda * tc;
  const cif = valorGTQ + fleteSeguroGTQ;
  const dai = cif * Number(g.dai_pct || 0) / 100;
  const localesGTQ = Number(g.aduana || 0) + Number(g.transporte_local || 0) + Number(g.otros || 0);
  const totalGTQ = cif + dai + localesGTQ;
  const factor = valorGTQ ? totalGTQ / valorGTQ : 0;
  return {
    valorMoneda, valorGTQ, fleteSeguroGTQ, cif, dai, localesGTQ, totalGTQ, factor,
    lineas: items.map((it) => {
      const unitGTQ = Number(it.costo_unit || 0) * tc;
      return { ...it, unitGTQ, unitPuesto: unitGTQ * factor, totalPuesto: unitGTQ * factor * Number(it.cantidad || 0) };
    }),
  };
}

export const money = (n, cur = "GTQ") => {
  try { return new Intl.NumberFormat("es-GT", { style: "currency", currency: cur, maximumFractionDigits: 2 }).format(Number(n) || 0); }
  catch { return `${cur} ${(Number(n) || 0).toFixed(2)}`; }
};
