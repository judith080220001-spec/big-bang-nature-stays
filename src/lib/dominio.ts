// Reglas y utilidades de dominio de Big Bang Nature Stays (sin acceso a red).

export type Rol = "participante" | "tallerista" | "coordinacion" | "administracion";
export type Fila = Record<string, unknown>;

export const NOMBRE_ROL: Record<Rol, string> = {
  participante: "Participante",
  tallerista: "Tallerista",
  coordinacion: "Coordinación",
  administracion: "Administración",
};

const sinAcentos = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export function normalizarRol(valor: unknown): Rol | null {
  if (typeof valor !== "string") return null;
  const v = sinAcentos(valor);
  if (v.startsWith("admin")) return "administracion";
  if (v.startsWith("coord")) return "coordinacion";
  if (v.startsWith("taller")) return "tallerista";
  if (v.startsWith("particip")) return "participante";
  return null;
}

/** Panel al que entra cada rol. */
export function rutaPorRol(rol: Rol | null) {
  if (rol === "participante") return "/participante" as const;
  if (rol === "tallerista") return "/tallerista" as const;
  if (rol === "coordinacion" || rol === "administracion") return "/gestion" as const;
  return null;
}

/** Solo las ediciones publicadas admiten iniciar una inscripción. */
export function puedeInscribirse(estado: string | null | undefined) {
  return estado === "Publicada";
}

/** Primer valor no vacío entre varias columnas posibles. */
export function campo(fila: Fila | null | undefined, ...claves: string[]): unknown {
  if (!fila) return undefined;
  for (const c of claves) {
    const v = fila[c];
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return undefined;
}

export function texto(v: unknown, vacio = "—"): string {
  if (v === undefined || v === null || v === "") return vacio;
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return JSON.stringify(v);
}

export function numero(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return null;
}

const fmtNumero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 });
export function dinero(v: unknown): string {
  const n = numero(v);
  return n === null ? "—" : `$ ${fmtNumero.format(n)}`;
}

const SOLO_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;
const FECHA_HORA = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/;

export function aFecha(v: unknown): Date | null {
  if (v instanceof Date) return v;
  if (typeof v !== "string") return null;
  const m = SOLO_FECHA.exec(v);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (FECHA_HORA.test(v)) {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

const fmtFecha = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", year: "numeric" });
const fmtFechaHora = new Intl.DateTimeFormat("es-AR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function fecha(v: unknown): string {
  const d = aFecha(v);
  return d ? fmtFecha.format(d) : texto(v);
}

export function fechaHora(v: unknown): string {
  const d = aFecha(v);
  if (!d) return texto(v);
  return typeof v === "string" && SOLO_FECHA.test(v) ? fmtFecha.format(d) : fmtFechaHora.format(d);
}

export function rangoFechas(inicio: unknown, fin: unknown): string {
  if (!fin || inicio === fin) return fecha(inicio);
  return `${fecha(inicio)} – ${fecha(fin)}`;
}

/** Días completos que faltan hasta una fecha (negativo si ya pasó). */
export function diasHasta(v: unknown, ahora: Date = new Date()): number | null {
  const d = aFecha(v);
  if (!d) return null;
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const dia = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((dia.getTime() - hoy.getTime()) / 86_400_000);
}

export type Tono = "ok" | "aviso" | "peligro" | "neutro";

export function tonoEstado(estado: unknown): Tono {
  if (typeof estado !== "string") return "neutro";
  const e = sinAcentos(estado);
  if (/cancel|anul|revoc|ausente|vencid|rechaz|error|fall/.test(e)) return "peligro";
  if (/pre-?inscrip|pendiente|tarde|espera|borrador|abiert|propuest/.test(e)) return "aviso";
  if (/confirm|pagad|emitid|publicad|presente|aprob|registrad|activ|vigente|ok|exito/.test(e))
    return "ok";
  return "neutro";
}

export function etiqueta(clave: string): string {
  const t = clave.replace(/_/g, " ").replace(/\bid\b/g, "ID").trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const ES_DINERO = /monto|precio|importe|saldo|total|honorario|devolucion|credito|sena/;

export function esColumnaDinero(clave: string) {
  return ES_DINERO.test(clave) && !/cupo|plazas|cant|horas|dias|porcentaje|pct/.test(clave);
}

export function formatearValor(clave: string, v: unknown): string {
  if (v === undefined || v === null || v === "") return "—";
  if (typeof v === "boolean") return v ? "Sí" : "No";
  if (typeof v === "number") return esColumnaDinero(clave) ? dinero(v) : fmtNumero.format(v);
  if (typeof v === "string") return aFecha(v) ? fechaHora(v) : v;
  return JSON.stringify(v);
}

/** Resumen corto de lo que devuelve una operación de la base de datos. */
export function resumirResultado(data: unknown): string {
  const uno = Array.isArray(data) ? data[0] : data;
  if (uno === undefined || uno === null) return "";
  if (typeof uno !== "object") return String(uno);
  return Object.entries(uno as Fila)
    .filter(([, v]) => v !== null && typeof v !== "object")
    .slice(0, 5)
    .map(([k, v]) => `${etiqueta(k)}: ${formatearValor(k, v)}`)
    .join(" · ");
}

/** Columnas que identifican una fila para actualizarla o eliminarla. */
export function claveDe(fila: Fila): Fila {
  if (fila["id"] !== undefined && fila["id"] !== null) return { id: fila["id"] };
  const clave: Fila = {};
  for (const [k, v] of Object.entries(fila)) if (k.endsWith("_id") && v !== null) clave[k] = v;
  return clave;
}

export type ReglasDevolucion = {
  devolucion_mas_15d_pct: number;
  devolucion_7_a_15d_pct: number;
  credito_7_a_15d_pct: number;
};

export type Devolucion = {
  tipo: "devolucion" | "credito" | "ninguna";
  porcentaje: number;
  monto: number;
};

/**
 * Estimación de lo que se recupera al cancelar: más de 15 días antes del inicio aplica
 * el porcentaje mayor; entre 7 y 15 días, devolución parcial o crédito a elección;
 * con menos de 7 días no corresponde devolución. El cálculo definitivo lo hace la base.
 */
export function estimarDevolucion(
  pagado: number,
  diasFaltantes: number,
  reglas: ReglasDevolucion,
  preferirCredito: boolean,
): Devolucion {
  const armar = (tipo: Devolucion["tipo"], pct: number): Devolucion => {
    const porcentaje = pct <= 1 ? pct * 100 : pct;
    return { tipo, porcentaje, monto: Math.round(pagado * porcentaje) / 100 };
  };
  if (diasFaltantes > 15) return armar("devolucion", reglas.devolucion_mas_15d_pct);
  if (diasFaltantes >= 7)
    return preferirCredito
      ? armar("credito", reglas.credito_7_a_15d_pct)
      : armar("devolucion", reglas.devolucion_7_a_15d_pct);
  return { tipo: "ninguna", porcentaje: 0, monto: 0 };
}
