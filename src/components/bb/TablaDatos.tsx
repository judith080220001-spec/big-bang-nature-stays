import type { ReactNode } from "react";

import { EstadoBadge } from "@/components/bb/EstadoBadge";
import { etiqueta, formatearValor, type Fila } from "@/lib/dominio";

export type ColumnaExtra = { titulo: string; render: (fila: Fila) => ReactNode };

type Props = {
  filas: Fila[];
  primero?: string[];
  ocultar?: string[];
  extras?: ColumnaExtra[];
  acciones?: (fila: Fila) => ReactNode;
  vacio?: string;
};

const ORDEN_RECIENTE = ["created_at", "creado_en", "ocurrido_en", "registrado_en", "fecha"];
const MAX_FILAS = 200;

function ordenar(filas: Fila[]): Fila[] {
  const clave = ORDEN_RECIENTE.find((c) => filas.some((f) => typeof f[c] === "string"));
  if (!clave) return filas;
  return [...filas].sort((a, b) => String(b[clave] ?? "").localeCompare(String(a[clave] ?? "")));
}

/** Tabla que muestra las columnas que devuelva la base de datos, sin conocerlas de antemano. */
export function TablaDatos({ filas, primero = [], ocultar = [], extras = [], acciones, vacio }: Props) {
  if (filas.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
        {vacio ?? "No hay registros para mostrar."}
      </p>
    );
  }

  const todas = new Set<string>();
  for (const f of filas) for (const k of Object.keys(f)) todas.add(k);
  const columnas = [
    ...primero.filter((c) => todas.has(c)),
    ...[...todas].filter((c) => !primero.includes(c)),
  ].filter((c) => !ocultar.includes(c));
  const visibles = ordenar(filas).slice(0, MAX_FILAS);

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="overflow-x-auto">
        <table className="w-full min-w-max text-left text-sm">
          <thead className="bg-muted/70 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              {extras.map((e) => (
                <th key={e.titulo} className="px-3 py-2.5 font-semibold">
                  {e.titulo}
                </th>
              ))}
              {columnas.map((c) => (
                <th key={c} className="px-3 py-2.5 font-semibold">
                  {etiqueta(c)}
                </th>
              ))}
              {acciones ? <th className="px-3 py-2.5 text-right font-semibold">Acciones</th> : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visibles.map((f, i) => (
              <tr key={String(f["id"] ?? i)} className="align-top hover:bg-muted/40">
                {extras.map((e) => (
                  <td key={e.titulo} className="px-3 py-2.5">
                    {e.render(f)}
                  </td>
                ))}
                {columnas.map((c) => {
                  const valor = formatearValor(c, f[c]);
                  return (
                    <td key={c} className="max-w-72 px-3 py-2.5">
                      {c === "estado" && f[c] ? (
                        <EstadoBadge estado={f[c]} />
                      ) : (
                        <span className="line-clamp-2 break-words" title={valor}>
                          {valor}
                        </span>
                      )}
                    </td>
                  );
                })}
                {acciones ? (
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap justify-end gap-1.5">{acciones(f)}</div>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {filas.length > MAX_FILAS ? (
        <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
          Se muestran los {MAX_FILAS} registros más recientes de {filas.length}.
        </p>
      ) : null}
    </div>
  );
}
