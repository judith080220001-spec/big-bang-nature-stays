import { queryOptions } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";

import { campo, normalizarRol, type Fila, type Rol } from "./dominio";
import { supabase } from "./supabase";

export type EdicionAgenda = {
  edicion_id: string;
  edicion_codigo: string;
  fecha_inicio: string;
  fecha_fin: string | null;
  cupo_total: number;
  minimo_abrir: number | null;
  domos_bloqueados_cant: number;
  plazas_alojamiento_totales: number;
  plazas_sin_alojamiento_totales: number;
  precio_sin_alojamiento: number | null;
  precio_con_alojamiento: number | null;
  estado: string;
  revision: number | null;
  taller_id: string;
  taller_titulo: string;
  taller_descripcion: string | null;
  modalidad: string | null;
  cantidad_sesiones: number | null;
  horas_totales: number | null;
  exige_obra_final: boolean | null;
  descripcion_obra: string | null;
  materiales_incluidos: string | null;
  programa: string | null;
  espacio_nombre: string | null;
  tallerista_id: string | null;
  tallerista_nombre: string | null;
  plazas_ocupadas: number;
  cupo_restante: number;
  plazas_alojamiento_ocupadas: number;
  plazas_alojamiento_libres: number;
  plazas_sin_alojamiento_ocupadas: number;
  plazas_sin_alojamiento_libres: number;
};

export type ConstanciaPublica = {
  codigo_verificacion: string;
  numero_correlativo: string | null;
  taller_titulo: string | null;
  edicion_codigo: string | null;
  horas_acreditadas: number | null;
  estado: string | null;
};

export const agendaQuery = queryOptions({
  queryKey: ["agenda"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("vista_agenda_publica")
      .select("*")
      .order("fecha_inicio", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as EdicionAgenda[];
  },
  staleTime: 30_000,
});

async function leerTabla(tabla: string, filtro?: Record<string, string>): Promise<Fila[]> {
  let consulta = supabase.from(tabla).select("*").limit(1000);
  for (const [k, v] of Object.entries(filtro ?? {})) consulta = consulta.eq(k, v);
  const { data, error } = await consulta;
  if (error) throw new Error(error.message);
  return (data ?? []) as Fila[];
}

/** Filas de una tabla tal como las deja ver la base de datos a quien inició sesión. */
export const tablaQuery = (tabla: string, filtro?: Record<string, string>) =>
  queryOptions({
    queryKey: ["tabla", tabla, filtro ?? null],
    queryFn: () => leerTabla(tabla, filtro),
    staleTime: 10_000,
  });

/** Igual que tablaQuery, pero una tabla sin permiso de lectura cuenta como vacía. */
export const tablaOpcionalQuery = (tabla: string) =>
  queryOptions({
    queryKey: ["tabla", tabla, "opcional"],
    queryFn: () => leerTabla(tabla).catch(() => [] as Fila[]),
    staleTime: 60_000,
  });

export async function verificarConstancia(codigo: string): Promise<ConstanciaPublica | null> {
  const { data, error } = await supabase.rpc("rpc_verificar_constancia_publica", {
    p_codigo: codigo,
  });
  if (error) throw new Error(error.message);
  const filas = (Array.isArray(data) ? data : data ? [data] : []) as ConstanciaPublica[];
  return filas[0] ?? null;
}

function sinIndefinidos(o: Fila): Fila {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
}

/**
 * Llama a una operación transaccional. Primero envía solo los datos del formulario;
 * si la base exige también los opcionales (fecha actual, etc.), reintenta con ellos.
 */
export async function llamarRpc(nombre: string, args: Fila, respaldo: Fila = {}): Promise<unknown> {
  const base = sinIndefinidos(args);
  let r = await supabase.rpc(nombre, base);
  if (r.error?.code === "PGRST202") {
    r = await supabase.rpc(nombre, {
      p_ahora: new Date().toISOString(),
      ...sinIndefinidos(respaldo),
      ...base,
    });
  }
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

export const nuevoComando = () => crypto.randomUUID();

export type Acceso = { rol: Rol | null; perfil: Fila | null; error: string | null };

export async function resolverAcceso(user: User): Promise<Acceso> {
  const meta: Fila = { ...user.user_metadata, ...user.app_metadata };
  const { data, error } = await supabase
    .from("perfiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  const perfil = (data ?? null) as Fila | null;
  const rol = normalizarRol(campo(perfil, "rol")) ?? normalizarRol(campo(meta, "rol", "role"));
  return { rol, perfil, error: error?.message ?? null };
}

export const accesoQuery = (user: User) =>
  queryOptions({
    queryKey: ["acceso", user.id],
    queryFn: () => resolverAcceso(user),
    staleTime: 5 * 60_000,
  });

/** Nombre visible de una persona a partir del id de su perfil. */
export function nombrePersona(perfiles: Fila[], id: unknown): string {
  if (id === undefined || id === null) return "—";
  const p = perfiles.find((f) => f["id"] === id);
  const nombre = campo(p, "nombre_completo", "email");
  return typeof nombre === "string" ? nombre : `Participante ${String(id).slice(0, 8)}`;
}

export const ESTADOS_ACTIVOS = ["Pre-inscripción", "Confirmada", "Saldo pagado"];

/** Suma de lo cobrado (señas y saldos no anulados) de una inscripción. */
export function totalPagado(pagos: Fila[], inscripcionId: unknown): number {
  return pagos
    .filter(
      (p) =>
        p["inscripcion_id"] === inscripcionId &&
        p["anulado"] !== true &&
        (p["concepto"] === "Seña" || p["concepto"] === "Saldo"),
    )
    .reduce((s, p) => s + (Number(p["monto"]) || 0), 0);
}
