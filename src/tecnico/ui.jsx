import { useEffect, useState } from "react";

// Estilos para celular: los anchos fijos de escritorio pasan a una columna.
const CSS = `
html,body{margin:0;padding:0;-webkit-text-size-adjust:100%}
*{box-sizing:border-box}
@media (max-width:760px){
  .eq-page{padding:14px!important}
  .eq-grid,.eq-split{grid-template-columns:1fr!important}
  .eq-grid>*,.eq-split>*{grid-column:auto!important}
  .eq-stats{grid-template-columns:repeat(2,minmax(0,1fr))!important}
  .eq-stats>*:last-child:nth-child(odd){grid-column:span 2!important}
  .eq-modal{padding:0!important;align-items:flex-end!important}
  .eq-modal>div{max-width:100%!important;max-height:94dvh!important;border-radius:16px 16px 0 0!important}
  input,select,textarea{font-size:16px!important}
  .eq-hide-m{display:none!important}
}
@media (min-width:761px){.eq-only-m{display:none!important}}
`;
if (typeof document !== "undefined" && !document.getElementById("eq-css")) {
  const st = document.createElement("style");
  st.id = "eq-css";
  st.textContent = CSS;
  document.head.appendChild(st);
}

export const MOBILE_BP = 760;
export function useIsMobile() {
  const q = () => typeof window !== "undefined" && window.innerWidth <= MOBILE_BP;
  const [m, setM] = useState(q);
  useEffect(() => {
    const h = () => setM(q());
    window.addEventListener("resize", h);
    return () => window.removeEventListener("resize", h);
  }, []);
  return m;
}

// Tarjeta para listas en celular (en lugar de tablas anchas)
export const MCard = ({ children, onClick, accent }) => (
  <div onClick={onClick} style={{ background: "white", border: "1px solid #EEF2F7", borderLeft: accent ? `4px solid ${accent}` : "1px solid #EEF2F7", borderRadius: 12, padding: "12px 14px", marginBottom: 10, cursor: onClick ? "pointer" : "default", fontSize: 13 }}>
    {children}
  </div>
);
import { C } from "./theme.js";

export const Page = ({ title, subtitle, actions, children }) => (
  <div className="eq-page" style={{ padding: 24 }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
      <div>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: C.g900 }}>{title}</h2>
        {subtitle && <p style={{ margin: "4px 0 0", fontSize: 13, color: C.g500 }}>{subtitle}</p>}
      </div>
      {actions && <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{actions}</div>}
    </div>
    {children}
  </div>
);

export const Card = ({ title, right, children, style, pad = 18 }) => (
  <div style={{ background: "white", borderRadius: 12, border: `1px solid ${C.g200}`, ...style }}>
    {title && (
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: `14px ${pad}px`, borderBottom: `1px solid ${C.g200}` }}>
        <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: C.g900 }}>{title}</h3>
        {right}
      </div>
    )}
    <div style={{ padding: pad }}>{children}</div>
  </div>
);

export const Btn = ({ children, onClick, kind = "primary", small, disabled, type = "button", title }) => {
  const k = {
    primary: { background: C.primary, color: "white", border: "none" },
    accent: { background: C.accent, color: "white", border: "none" },
    ghost: { background: "white", color: C.g700, border: `1px solid ${C.g300}` },
    danger: { background: "white", color: C.danger, border: `1px solid ${C.danger}` },
  }[kind];
  return (
    <button type={type} title={title} disabled={disabled} onClick={onClick}
      style={{ ...k, padding: small ? "5px 10px" : "9px 14px", borderRadius: 8, cursor: disabled ? "default" : "pointer", fontSize: small ? 11 : 12, fontWeight: 600, opacity: disabled ? 0.5 : 1, whiteSpace: "nowrap" }}>
      {children}
    </button>
  );
};

const TONOS = {
  Vencido: ["#FDECEC", C.danger], Próximo: ["#FFF4E0", "#B26A00"], Pendiente: [C.g200, C.g700],
  Programado: ["#E3F2FD", "#1565C0"], Realizado: ["#E8F5E9", C.success], Cancelado: [C.g200, C.g500],
  "Sin fecha": [C.g200, C.g500], Libre: ["#E8F5E9", C.success], Ocupado: ["#FFF4E0", "#B26A00"], Ausente: [C.g200, C.g500],
};
export const Badge = ({ text, tone }) => {
  const [bg, color] = TONOS[tone || text] || [C.g200, C.g700];
  return <span style={{ background: bg, color, fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 20, whiteSpace: "nowrap" }}>{text}</span>;
};

export const Stat = ({ label, value, color = C.primary, hint, onClick }) => (
  <div onClick={onClick} style={{ background: "white", border: `1px solid ${C.g200}`, borderRadius: 12, padding: 16, cursor: onClick ? "pointer" : "default", borderTop: `3px solid ${color}` }}>
    <div style={{ fontSize: 11, color: C.g500, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.4px" }}>{label}</div>
    <div style={{ fontSize: 26, fontWeight: 700, color, marginTop: 4 }}>{value}</div>
    {hint && <div style={{ fontSize: 11, color: C.g500, marginTop: 2 }}>{hint}</div>}
  </div>
);

export const Field = ({ label, children, span = 1 }) => (
  <label style={{ display: "block", gridColumn: `span ${span}` }}>
    <span style={{ display: "block", fontSize: 11, fontWeight: 700, color: C.g700, marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.4px" }}>{label}</span>
    {children}
  </label>
);

const inputStyle = { width: "100%", padding: "8px 10px", border: `1px solid ${C.g300}`, borderRadius: 8, fontSize: 13, boxSizing: "border-box", background: "white" };
export const Input = (p) => <input {...p} style={{ ...inputStyle, ...p.style }} />;
export const Textarea = (p) => <textarea rows={3} {...p} style={{ ...inputStyle, resize: "vertical", ...p.style }} />;
export const Select = ({ options, ...p }) => (
  <select {...p} style={{ ...inputStyle, ...p.style }}>
    {options.map((o) => (typeof o === "string" ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
  </select>
);

export const Modal = ({ title, onClose, children, width = 640, footer }) => {
  useEffect(() => {
    const h = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  return (
    <div className="eq-modal" onMouseDown={onClose} style={{ position: "fixed", inset: 0, background: "rgba(10,37,64,0.45)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 16 }}>
      <div onMouseDown={(e) => e.stopPropagation()} style={{ background: "white", borderRadius: 14, width: "100%", maxWidth: width, maxHeight: "90vh", display: "flex", flexDirection: "column", boxShadow: "0 20px 60px rgba(0,0,0,0.25)" }}>
        <div style={{ padding: "16px 20px", borderBottom: `1px solid ${C.g200}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0, fontSize: 16, color: C.g900 }}>{title}</h3>
          <button onClick={onClose} style={{ border: "none", background: "none", fontSize: 20, cursor: "pointer", color: C.g500 }}>×</button>
        </div>
        <div style={{ padding: 20, overflowY: "auto" }}>{children}</div>
        {footer && <div style={{ padding: "12px 20px", borderTop: `1px solid ${C.g200}`, display: "flex", justifyContent: "flex-end", gap: 8 }}>{footer}</div>}
      </div>
    </div>
  );
};

export const Table = ({ head, children, empty }) => (
  <div style={{ background: "white", borderRadius: 12, border: `1px solid ${C.g200}`, overflowX: "auto" }}>
    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
      <thead>
        <tr style={{ background: C.g100, borderBottom: `2px solid ${C.g200}` }}>
          {head.map((h, i) => <th key={i} style={{ textAlign: "left", padding: "10px 14px", color: C.g700, fontWeight: 600, whiteSpace: "nowrap" }}>{h}</th>)}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
    {empty && <div style={{ padding: 28, textAlign: "center", color: C.g500, fontSize: 13 }}>{empty}</div>}
  </div>
);
export const Td = ({ children, style }) => <td style={{ padding: "10px 14px", borderBottom: `1px solid ${C.g200}`, color: C.g900, verticalAlign: "top", ...style }}>{children}</td>;

export const grid = (cols) => ({ display: "grid", gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))`, gap: 14 });
