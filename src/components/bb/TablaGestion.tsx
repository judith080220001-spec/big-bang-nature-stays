import { useSuspenseQuery } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";

import { EditorFila } from "@/components/bb/EditorFila";
import { TablaDatos, type ColumnaExtra } from "@/components/bb/TablaDatos";
import { Button } from "@/components/ui/button";
import { useOperacion } from "@/hooks/use-operacion";
import { tablaQuery } from "@/lib/datos";
import { claveDe, type Fila } from "@/lib/dominio";
import { supabase } from "@/lib/supabase";

type Props = {
  tabla: string;
  titulo: string;
  descripcion?: string;
  primero?: string[];
  extras?: ColumnaExtra[];
  editable?: boolean;
  creable?: boolean;
  eliminable?: boolean;
  acciones?: (fila: Fila) => ReactNode;
  /** Columnas exactas de la tabla, para poder agregar aunque esté vacía. */
  plantillaBase?: Fila;
};

/** Sección de una tabla con lectura y, según permisos, alta, edición y baja. */
export function TablaGestion({
  tabla,
  titulo,
  descripcion,
  primero,
  extras,
  editable,
  creable,
  eliminable,
  acciones,
  plantillaBase,
}: Props) {
  const { data: filas } = useSuspenseQuery(tablaQuery(tabla));
  const [editando, setEditando] = useState<Fila | "nuevo" | null>(null);
  const plantilla = plantillaBase ?? filas[0];

  const eliminar = useOperacion(async (fila: Fila) => {
    const { error } = await supabase.from(tabla).delete().match(claveDe(fila));
    if (error) throw new Error(error.message);
    return null;
  }, "Registro eliminado");

  const conAcciones = editable || eliminable || acciones;

  return (
    <section className="space-y-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold">{titulo}</h2>
          {descripcion ? <p className="text-sm text-muted-foreground">{descripcion}</p> : null}
        </div>
        {creable && plantilla ? (
          <Button size="sm" variant="outline" onClick={() => setEditando("nuevo")}>
            <Plus /> Agregar
          </Button>
        ) : null}
      </div>
      <TablaDatos
        filas={filas}
        {...(primero ? { primero } : {})}
        {...(extras ? { extras } : {})}
        {...(conAcciones
          ? {
              acciones: (f: Fila) => (
                <>
                  {acciones?.(f)}
                  {editable ? (
                    <Button size="sm" variant="ghost" onClick={() => setEditando(f)}>
                      <Pencil /> Editar
                    </Button>
                  ) : null}
                  {eliminable ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      disabled={eliminar.isPending}
                      onClick={() => {
                        if (window.confirm("¿Eliminar este registro?")) eliminar.mutate(f);
                      }}
                    >
                      <Trash2 /> Quitar
                    </Button>
                  ) : null}
                </>
              ),
            }
          : {})}
      />
      {editando && plantilla ? (
        <EditorFila
          tabla={tabla}
          titulo={editando === "nuevo" ? `Agregar a ${titulo.toLowerCase()}` : `Editar ${titulo.toLowerCase()}`}
          {...(editando === "nuevo" ? {} : { fila: editando })}
          plantilla={plantilla}
          alCerrar={() => setEditando(null)}
        />
      ) : null}
    </section>
  );
}
