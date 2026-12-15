import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { resumirResultado } from "@/lib/dominio";

/** Ejecuta una escritura, avisa del resultado y refresca los datos en pantalla. */
export function useOperacion<T>(
  fn: (valor: T) => Promise<unknown>,
  exito: string,
  alTerminar?: (data: unknown) => void,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data) => {
      const detalle = resumirResultado(data);
      if (detalle) toast.success(exito, { description: detalle });
      else toast.success(exito);
      void queryClient.invalidateQueries({ queryKey: ["tabla"] });
      void queryClient.invalidateQueries({ queryKey: ["agenda"] });
      alTerminar?.(data);
    },
    onError: (e: Error) => {
      toast.error("No se pudo completar", { description: e.message });
    },
  });
}
