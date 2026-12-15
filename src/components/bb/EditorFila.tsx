import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useOperacion } from "@/hooks/use-operacion";
import { claveDe, etiqueta, type Fila } from "@/lib/dominio";
import { supabase } from "@/lib/supabase";

const NO_EDITABLES = ["created_at", "updated_at", "creado_en", "actualizado_en", "revision"];

type Props = {
  tabla: string;
  titulo: string;
  /** Fila a editar; sin ella se crea un registro nuevo. */
  fila?: Fila;
  /** Fila de ejemplo de la que se toman las columnas al crear. */
  plantilla: Fila;
  alCerrar: () => void;
};

function aTexto(v: unknown): string {
  if (v === null || v === undefined) return "";
  return typeof v === "object" ? JSON.stringify(v, null, 2) : String(v);
}

function desdeTexto(valor: string, ejemplo: unknown): unknown {
  if (valor.trim() === "") return null;
  if (typeof ejemplo === "number") return Number(valor);
  if (typeof ejemplo === "object" && ejemplo !== null) return JSON.parse(valor) as unknown;
  return valor;
}

/** Formulario que se arma con las columnas reales de la tabla. */
export function EditorFila({ tabla, titulo, fila, plantilla, alCerrar }: Props) {
  const base = fila ?? plantilla;
  const columnas = Object.keys(base).filter(
    (c) => !NO_EDITABLES.includes(c) && !(fila && c === "id"),
  );
  const [valores, setValores] = useState<Record<string, string | boolean>>(() =>
    Object.fromEntries(
      columnas.map((c) => {
        const v = fila ? fila[c] : null;
        return [c, typeof base[c] === "boolean" ? v === true : aTexto(v)];
      }),
    ),
  );

  const guardar = useOperacion(
    async () => {
      const cambios: Fila = {};
      for (const c of columnas) {
        const actual = valores[c];
        const nuevo = typeof actual === "boolean" ? actual : desdeTexto(actual ?? "", base[c]);
        if (fila) {
          if (aTexto(nuevo) !== aTexto(fila[c])) cambios[c] = nuevo;
        } else if (nuevo !== null) {
          cambios[c] = nuevo;
        }
      }
      if (Object.keys(cambios).length === 0) return null;
      const consulta = fila
        ? supabase.from(tabla).update(cambios).match(claveDe(fila)).select()
        : supabase.from(tabla).insert(cambios).select();
      const { data, error } = await consulta;
      if (error) throw new Error(error.message);
      if (fila && (data ?? []).length === 0)
        throw new Error("La base de datos no permitió el cambio con tu rol.");
      return null;
    },
    fila ? "Cambios guardados" : "Registro creado",
    alCerrar,
  );

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && alCerrar()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>
            {fila ? "Solo se guardan los campos que cambies." : "Deja vacío lo que no corresponda."}
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            guardar.mutate(undefined);
          }}
        >
          {columnas.map((c) => {
            const valor = valores[c];
            const id = `campo-${tabla}-${c}`;
            if (typeof valor === "boolean") {
              return (
                <label key={c} htmlFor={id} className="flex items-center gap-2 text-sm font-medium">
                  <input
                    id={id}
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={valor}
                    onChange={(e) => setValores((v) => ({ ...v, [c]: e.target.checked }))}
                  />
                  {etiqueta(c)}
                </label>
              );
            }
            const largo = typeof base[c] === "object" && base[c] !== null;
            return (
              <div key={c} className={largo ? "space-y-1.5 sm:col-span-2" : "space-y-1.5"}>
                <Label htmlFor={id}>{etiqueta(c)}</Label>
                {largo ? (
                  <Textarea
                    id={id}
                    rows={4}
                    className="font-mono text-xs"
                    value={valor ?? ""}
                    onChange={(e) => setValores((v) => ({ ...v, [c]: e.target.value }))}
                  />
                ) : (
                  <Input
                    id={id}
                    type={typeof base[c] === "number" ? "number" : "text"}
                    step="any"
                    value={valor ?? ""}
                    onChange={(e) => setValores((v) => ({ ...v, [c]: e.target.value }))}
                  />
                )}
              </div>
            );
          })}
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={alCerrar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={guardar.isPending}>
              {guardar.isPending ? "Guardando…" : "Guardar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
