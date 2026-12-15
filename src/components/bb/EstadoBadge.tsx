import { tonoEstado, texto, type Tono } from "@/lib/dominio";
import { cn } from "@/lib/utils";

const CLASES: Record<Tono, string> = {
  ok: "border-success/25 bg-success/10 text-success",
  aviso: "border-warning/30 bg-warning/10 text-warning",
  peligro: "border-destructive/25 bg-destructive/10 text-destructive",
  neutro: "border-border bg-muted text-muted-foreground",
};

export function EstadoBadge({ estado, className }: { estado: unknown; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        CLASES[tonoEstado(estado)],
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {texto(estado, "Sin estado")}
    </span>
  );
}
