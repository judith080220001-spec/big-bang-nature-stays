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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type Props = {
  titulo: string;
  descripcion: string;
  confirmar: string;
  pendiente: boolean;
  tono?: "destructive" | "default";
  alConfirmar: (motivo: string) => void;
  alCerrar: () => void;
};

/** Pide un motivo obligatorio antes de una acción que queda registrada. */
export function DialogoMotivo({ titulo, descripcion, confirmar, pendiente, tono = "destructive", alConfirmar, alCerrar }: Props) {
  const [motivo, setMotivo] = useState("");
  const valido = motivo.trim().length >= 3;
  return (
    <Dialog open onOpenChange={(abierto) => !abierto && alCerrar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>{descripcion}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (valido) alConfirmar(motivo.trim());
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="motivo">Motivo (obligatorio)</Label>
            <Textarea
              id="motivo"
              rows={3}
              required
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={alCerrar}>
              Volver
            </Button>
            <Button type="submit" variant={tono} disabled={!valido || pendiente}>
              {pendiente ? "Procesando…" : confirmar}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
