import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { ClipboardCheck } from "lucide-react";

import { EstadoBadge } from "@/components/bb/EstadoBadge";
import { Limite } from "@/components/bb/Limite";
import { TablaGestion } from "@/components/bb/TablaGestion";
import { Button } from "@/components/ui/button";
import { useOperacion } from "@/hooks/use-operacion";
import { agendaQuery, nombrePersona, tablaOpcionalQuery, tablaQuery } from "@/lib/datos";
import { fechaHora, rangoFechas, texto, type Fila } from "@/lib/dominio";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

const PESTANAS = [
  { id: "ediciones", titulo: "Mis ediciones y sesiones" },
  { id: "asistencia", titulo: "Asistencia y obras" },
  { id: "liquidaciones", titulo: "Liquidaciones" },
] as const;
const MARCAS = ["Presente", "Tarde", "Ausente"] as const;
const ASISTEN = ["Confirmada", "Saldo pagado"];

export const Route = createFileRoute("/_authenticated/tallerista")({
  validateSearch: (s: Record<string, unknown>): { tab?: string; sesion?: string } => ({
    ...(typeof s["tab"] === "string" ? { tab: s["tab"] } : {}),
    ...(typeof s["sesion"] === "string" ? { sesion: s["sesion"] } : {}),
  }),
  beforeLoad: ({ context }) => {
    if (context.rol !== "tallerista") throw redirect({ to: "/panel" });
  },
  head: () => ({ meta: [{ title: "Panel del tallerista · Big Bang Nature Stays" }, { name: "robots", content: "noindex" }] }),
  component: Panel,
});

function Panel() {
  const { tab = "ediciones" } = Route.useSearch();
  const { perfil, user } = Route.useRouteContext();
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-terracota-profundo">Panel del tallerista</p>
      <h1 className="mt-2 text-3xl font-semibold text-primary sm:text-4xl">
        {texto(perfil?.["nombre_completo"], user.email ?? "Tallerista")}
      </h1>
      <nav className="mt-6 flex gap-1 overflow-x-auto rounded-full border border-border bg-card p-1 text-sm" aria-label="Secciones">
        {PESTANAS.map((p) => (
          <Link
            key={p.id}
            to="/tallerista"
            search={{ tab: p.id }}
            className={cn(
              "whitespace-nowrap rounded-full px-4 py-1.5 font-medium",
              tab === p.id ? "bg-primary text-primary-foreground" : "text-muted-foreground",
            )}
          >
            {p.titulo}
          </Link>
        ))}
      </nav>
      <div className="mt-8">
        <Limite key={tab}>
          {tab === "asistencia" ? (
            <Asistencia />
          ) : tab === "liquidaciones" ? (
            <TablaGestion
              tabla="liquidaciones"
              titulo="Mis liquidaciones de honorarios"
              descripcion="Sesiones dictadas y honorarios liquidados por período."
              primero={["periodo", "sesiones_dictadas", "valor_sesion_aplicado", "total_liquidado", "estado"]}
            />
          ) : (
            <Ediciones />
          )}
        </Limite>
      </div>
    </div>
  );
}

/** Ediciones y sesiones asignadas a quien inició sesión. */
function useMisDatos() {
  const { user } = Route.useRouteContext();
  const { data: ediciones } = useSuspenseQuery(tablaQuery("ediciones"));
  const { data: sesiones } = useSuspenseQuery(tablaQuery("sesiones"));
  const { data: talleristas } = useSuspenseQuery(tablaOpcionalQuery("talleristas"));
  const { data: agenda } = useSuspenseQuery(agendaQuery);
  const miId = talleristas.find((t) => t["perfil_id"] === user.id)?.["id"];
  const misSesiones = [...(miId ? sesiones.filter((s) => s["tallerista_id"] === miId) : sesiones)].sort(
    (a, b) => String(a["inicio"]).localeCompare(String(b["inicio"])),
  );
  const misEdiciones = [
    ...(miId
      ? ediciones.filter(
          (e) => e["tallerista_id"] === miId || misSesiones.some((s) => s["edicion_id"] === e["id"]),
        )
      : ediciones),
  ].sort((a, b) => String(a["fecha_inicio"]).localeCompare(String(b["fecha_inicio"])));
  const titulo = (edicionId: unknown) =>
    agenda.find((a) => a.edicion_id === edicionId)?.taller_titulo ??
    texto(ediciones.find((e) => e["id"] === edicionId)?.["codigo"], texto(edicionId));
  return { misEdiciones, misSesiones, agenda, titulo };
}

function Ediciones() {
  const { misEdiciones, misSesiones, titulo } = useMisDatos();
  if (misEdiciones.length === 0)
    return <p className="rounded-2xl border border-dashed border-border bg-card px-4 py-12 text-center text-muted-foreground">No tienes ediciones asignadas.</p>;
  return (
    <div className="space-y-6">
      {misEdiciones.map((e) => {
        const sesiones = misSesiones.filter((s) => s["edicion_id"] === e["id"]);
        return (
          <article key={String(e["id"])} className="rounded-3xl border border-border bg-card p-6 shadow-suave">
            <div className="flex flex-wrap items-center gap-2">
              <EstadoBadge estado={e["estado"]} />
              <span className="text-xs font-medium text-muted-foreground">{texto(e["codigo"])}</span>
            </div>
            <h2 className="mt-3 text-2xl font-semibold text-primary">{titulo(e["id"])}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {rangoFechas(e["fecha_inicio"], e["fecha_fin"])} · cupo {texto(e["cupo_total"])}
            </p>
            {sesiones.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">Sin sesiones cargadas.</p>
            ) : (
              <ul className="mt-4 divide-y divide-border rounded-2xl border border-border text-sm">
                {sesiones.map((s) => (
                  <li key={String(s["id"])} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-medium">
                        Sesión {texto(s["numero_sesion"])}: {texto(s["titulo"])} <EstadoBadge estado={s["estado"]} />
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {fechaHora(s["inicio"])} → {fechaHora(s["fin"])}
                        {s["motivo_suspension"] ? ` · ${texto(s["motivo_suspension"])}` : ""}
                      </p>
                    </div>
                    <Button asChild size="sm" variant="outline">
                      <Link to="/tallerista" search={{ tab: "asistencia", sesion: String(s["id"]) }}>
                        <ClipboardCheck /> <span className="hidden sm:inline">Asistencia</span>
                        <span className="sr-only sm:hidden">Tomar asistencia</span>
                      </Link>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </article>
        );
      })}
    </div>
  );
}

function Asistencia() {
  const { sesion: sesionId } = Route.useSearch();
  const { user } = Route.useRouteContext();
  const navigate = Route.useNavigate();
  const { misSesiones, agenda, titulo } = useMisDatos();
  const { data: inscripciones } = useSuspenseQuery(tablaQuery("inscripciones"));
  const { data: asistencias } = useSuspenseQuery(tablaQuery("asistencias"));
  const { data: perfiles } = useSuspenseQuery(tablaOpcionalQuery("perfiles"));

  const sesion = misSesiones.find((s) => s["id"] === sesionId) ?? misSesiones[0];
  const edicionId = sesion?.["edicion_id"];
  const exigeObra = agenda.find((a) => a.edicion_id === edicionId)?.exige_obra_final !== false;
  const lista = inscripciones.filter(
    (i) => i["edicion_id"] === edicionId && ASISTEN.includes(String(i["estado"])),
  );

  const marcar = useOperacion(async (v: { inscripcionId: unknown; estado: string }) => {
    if (!sesion) return null;
    const previa = asistencias.find(
      (a) => a["sesion_id"] === sesion["id"] && a["inscripcion_id"] === v.inscripcionId,
    );
    const { error } = previa
      ? await supabase
          .from("asistencias")
          .update({ estado: v.estado, registrado_por: user.id })
          .eq("id", previa["id"])
      : await supabase.from("asistencias").insert({
          sesion_id: sesion["id"],
          inscripcion_id: v.inscripcionId,
          estado: v.estado,
          registrado_por: user.id,
        });
    if (error) throw new Error(error.message);
    return null;
  }, "Asistencia guardada");

  const obra = useOperacion(async (v: { inscripcionId: unknown; entregada: boolean }) => {
    const { data, error } = await supabase
      .from("inscripciones")
      .update({ obra_entregada: v.entregada })
      .eq("id", v.inscripcionId)
      .select("id");
    if (error) throw new Error(error.message);
    if ((data ?? []).length === 0) throw new Error("La base de datos no permitió el cambio con tu rol.");
    return null;
  }, "Obra actualizada");

  if (!sesion)
    return <p className="rounded-2xl border border-dashed border-border bg-card px-4 py-12 text-center text-muted-foreground">No tienes sesiones asignadas.</p>;

  return (
    <section className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor="sesion" className="text-sm font-medium">
          Sesión
        </label>
        <select
          id="sesion"
          className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
          value={String(sesion["id"])}
          onChange={(e) => void navigate({ to: ".", search: { tab: "asistencia", sesion: e.target.value } })}
        >
          {misSesiones.map((s) => (
            <option key={String(s["id"])} value={String(s["id"])}>
              {titulo(s["edicion_id"])} · Sesión {texto(s["numero_sesion"])} · {fechaHora(s["inicio"])}
            </option>
          ))}
        </select>
      </div>

      {lista.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border bg-card px-4 py-10 text-center text-muted-foreground">
          Esta edición no tiene participantes confirmados.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-3xl border border-border bg-card">
          {lista.map((i) => {
            const marca = asistencias.find(
              (a) => a["sesion_id"] === sesion["id"] && a["inscripcion_id"] === i["id"],
            )?.["estado"];
            return (
              <li key={String(i["id"])} className="grid gap-3 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{nombrePersona(perfiles, i["participante_id"])}</p>
                  <p className="text-xs text-muted-foreground">
                    {texto(i["id"])} · {i["con_alojamiento"] === true ? "con domo" : "sin alojamiento"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex gap-1 rounded-full border border-border p-1" role="group" aria-label="Asistencia">
                    {MARCAS.map((m) => (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={marca === m}
                        disabled={marcar.isPending}
                        onClick={() => marcar.mutate({ inscripcionId: i["id"], estado: m })}
                        className={cn(
                          "cursor-pointer rounded-full px-3 py-1 text-xs font-semibold disabled:cursor-not-allowed",
                          marca === m
                            ? m === "Presente"
                              ? "bg-success text-primary-foreground"
                              : m === "Tarde"
                                ? "bg-warning text-primary-foreground"
                                : "bg-destructive text-destructive-foreground"
                            : "text-muted-foreground hover:bg-muted",
                        )}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  {exigeObra ? (
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        checked={i["obra_entregada"] === true}
                        disabled={obra.isPending}
                        onChange={(e) => obra.mutate({ inscripcionId: i["id"], entregada: e.target.checked })}
                      />
                      Obra entregada
                    </label>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
