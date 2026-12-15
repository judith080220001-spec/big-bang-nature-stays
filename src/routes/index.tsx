import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { BadgeCheck, CalendarDays, Clock, MapPin, Search, Tent, User, Users } from "lucide-react";
import { useState } from "react";

import heroAsset from "@/assets/domos-bosque.jpg.asset.json";
import { EstadoBadge } from "@/components/bb/EstadoBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { agendaQuery, verificarConstancia, type EdicionAgenda } from "@/lib/datos";
import { dinero, puedeInscribirse, rangoFechas } from "@/lib/dominio";
import { cn } from "@/lib/utils";

const DESCRIPCION =
  "Agenda de talleres de arte y retiros en domos geodésicos: fechas, precios con y sin domo, cupos libres y verificación de constancias.";

export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): { ver?: "abiertas" } =>
    s["ver"] === "abiertas" ? { ver: "abiertas" } : {},
  loader: ({ context }) => context.queryClient.ensureQueryData(agendaQuery),
  head: () => ({
    meta: [
      { title: "Agenda de talleres y retiros · Big Bang Nature Stays" },
      { name: "description", content: DESCRIPCION },
      { property: "og:title", content: "Agenda de talleres y retiros · Big Bang Nature Stays" },
      { property: "og:description", content: DESCRIPCION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Inicio,
  errorComponent: ErrorAgenda,
  notFoundComponent: () => <p className="p-10 text-center">No encontramos la agenda.</p>,
});

function ErrorAgenda({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-2xl font-semibold">No pudimos cargar la agenda</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {error instanceof Error ? error.message : "Error desconocido"}
      </p>
      <Button
        className="mt-6"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Reintentar
      </Button>
    </div>
  );
}

function Inicio() {
  const { data: agenda } = useSuspenseQuery(agendaQuery);
  const { ver } = Route.useSearch();
  const visibles = ver === "abiertas" ? agenda.filter((e) => puedeInscribirse(e.estado)) : agenda;

  return (
    <>
      <section className="mx-auto grid max-w-6xl gap-8 px-4 pb-10 pt-10 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-center lg:gap-12 lg:pt-16">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-terracota-profundo">
            Talleres de arte · Retiros en domos
          </p>
          <h1 className="mt-4 text-4xl font-semibold leading-[1.05] text-primary sm:text-5xl lg:text-6xl">
            Crear con las manos, dormir bajo el bosque.
          </h1>
          <p className="mt-5 max-w-md text-base text-muted-foreground sm:text-lg">
            Ediciones pequeñas de cerámica, acuarela y oficios, con la opción de quedarte en un domo
            geodésico entre árboles nativos.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <a href="#agenda">Ver la agenda</a>
            </Button>
            <Button asChild size="lg" variant="outline">
              <a href="#verificar">Verificar una constancia</a>
            </Button>
          </div>
        </div>
        <div className="relative">
          <img
            src={heroAsset.url}
            alt="Domos geodésicos blancos entre árboles nativos al atardecer"
            width={1792}
            height={1008}
            fetchPriority="high"
            className="aspect-[4/3] w-full rounded-[2rem] object-cover shadow-suave lg:aspect-[5/4]"
          />
          <div className="absolute -bottom-4 left-4 rounded-2xl bg-primary px-4 py-3 text-primary-foreground shadow-suave sm:left-6">
            <p className="font-display text-2xl font-semibold leading-none">{agenda.length}</p>
            <p className="mt-1 text-xs opacity-85">ediciones en agenda</p>
          </div>
        </div>
      </section>

      <section id="agenda" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-semibold text-primary">Agenda</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Cupos actualizados al momento. El cupo general y las plazas en domo se cuentan por
              separado.
            </p>
          </div>
          <div className="flex gap-1 rounded-full border border-border bg-card p-1 text-sm">
            <Link
              to="/"
              hash="agenda"
              className={cn(
                "rounded-full px-3.5 py-1.5 font-medium",
                ver !== "abiertas" ? "bg-primary text-primary-foreground" : "text-muted-foreground",
              )}
            >
              Todas
            </Link>
            <Link
              to="/"
              search={{ ver: "abiertas" }}
              hash="agenda"
              className={cn(
                "rounded-full px-3.5 py-1.5 font-medium",
                ver === "abiertas" ? "bg-primary text-primary-foreground" : "text-muted-foreground",
              )}
            >
              Inscripción abierta
            </Link>
          </div>
        </div>

        {visibles.length === 0 ? (
          <p className="mt-8 rounded-2xl border border-dashed border-border bg-card px-4 py-12 text-center text-muted-foreground">
            No hay ediciones para mostrar en este momento.
          </p>
        ) : (
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {visibles.map((e) => (
              <TarjetaEdicion key={e.edicion_id} edicion={e} />
            ))}
          </div>
        )}
      </section>

      <Verificador />
    </>
  );
}

function Cupo({ titulo, libres, total }: { titulo: string; libres: number; total: number }) {
  const pct = total > 0 ? Math.min(100, Math.max(0, ((total - libres) / total) * 100)) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="text-muted-foreground">{titulo}</span>
        <span className="font-semibold">
          {total > 0 ? `${libres} de ${total} libres` : "No aplica"}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div className="h-full rounded-full bg-terracota" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function TarjetaEdicion({ edicion: e }: { edicion: EdicionAgenda }) {
  const abierta = puedeInscribirse(e.estado);
  return (
    <article className="flex flex-col rounded-3xl border border-border bg-card p-6 shadow-suave">
      <div className="flex flex-wrap items-center gap-2">
        <EstadoBadge estado={e.estado} />
        {e.modalidad ? (
          <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold capitalize text-secondary-foreground">
            {e.modalidad}
          </span>
        ) : null}
        <span className="ml-auto text-xs font-medium text-muted-foreground">{e.edicion_codigo}</span>
      </div>
      <h3 className="mt-4 text-2xl font-semibold leading-tight text-primary">{e.taller_titulo}</h3>
      {e.taller_descripcion ? (
        <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{e.taller_descripcion}</p>
      ) : null}

      <dl className="mt-4 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
        <div className="flex items-center gap-2">
          <CalendarDays className="size-4 shrink-0 text-terracota-profundo" />
          <dd>{rangoFechas(e.fecha_inicio, e.fecha_fin)}</dd>
        </div>
        {e.tallerista_nombre ? (
          <div className="flex items-center gap-2">
            <User className="size-4 shrink-0 text-terracota-profundo" />
            <dd>{e.tallerista_nombre}</dd>
          </div>
        ) : null}
        {e.espacio_nombre ? (
          <div className="flex items-center gap-2">
            <MapPin className="size-4 shrink-0 text-terracota-profundo" />
            <dd>{e.espacio_nombre}</dd>
          </div>
        ) : null}
        {e.horas_totales ? (
          <div className="flex items-center gap-2">
            <Clock className="size-4 shrink-0 text-terracota-profundo" />
            <dd>
              {e.cantidad_sesiones ?? 1} {e.cantidad_sesiones === 1 ? "sesión" : "sesiones"} ·{" "}
              {e.horas_totales} h
            </dd>
          </div>
        ) : null}
      </dl>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-muted px-4 py-3">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Users className="size-3.5" /> Sin domo
          </p>
          <p className="mt-1 font-display text-xl font-semibold">
            {e.precio_sin_alojamiento === null ? "No disponible" : dinero(e.precio_sin_alojamiento)}
          </p>
        </div>
        <div className="rounded-2xl bg-muted px-4 py-3">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Tent className="size-3.5" /> Con domo
          </p>
          <p className="mt-1 font-display text-xl font-semibold">
            {e.precio_con_alojamiento === null ? "No disponible" : dinero(e.precio_con_alojamiento)}
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-3">
        <Cupo titulo="Cupo general" libres={e.cupo_restante} total={e.cupo_total} />
        <Cupo
          titulo="Plazas en domo"
          libres={e.plazas_alojamiento_libres}
          total={e.plazas_alojamiento_totales}
        />
        <Cupo
          titulo="Plazas sin alojamiento"
          libres={e.plazas_sin_alojamiento_libres}
          total={e.plazas_sin_alojamiento_totales}
        />
      </div>

      <div className="mt-6 flex-1" />
      {abierta ? (
        <Button asChild size="lg" className="w-full">
          <Link to="/inscripcion/$edicionId" params={{ edicionId: e.edicion_id }}>
            Inscribirme
          </Link>
        </Button>
      ) : (
        <p className="rounded-xl bg-muted px-4 py-2.5 text-center text-sm text-muted-foreground">
          Inscripción no disponible para esta edición
        </p>
      )}
    </article>
  );
}

function Verificador() {
  const [codigo, setCodigo] = useState("");
  const consulta = useMutation({ mutationFn: verificarConstancia });
  const limpio = codigo.trim().toUpperCase();

  return (
    <section id="verificar" className="scroll-mt-20 bg-primary text-primary-foreground">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:items-start">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] opacity-75">
            Verificador público
          </p>
          <h2 className="mt-3 text-3xl font-semibold">¿Es auténtica esta constancia?</h2>
          <p className="mt-3 max-w-md text-sm opacity-85">
            Ingresa el código impreso en la constancia (por ejemplo BB26CER1) y te mostramos el
            taller, la edición, las horas acreditadas y si sigue vigente.
          </p>
        </div>
        <div className="rounded-3xl bg-card p-6 text-card-foreground">
          <form
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              if (limpio) consulta.mutate(limpio);
            }}
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="codigo-constancia">Código de verificación</Label>
              <Input
                id="codigo-constancia"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                placeholder="BB26CER1"
                autoComplete="off"
                className="uppercase"
              />
            </div>
            <Button type="submit" disabled={!limpio || consulta.isPending}>
              <Search /> {consulta.isPending ? "Buscando…" : "Verificar"}
            </Button>
          </form>

          <div className="mt-5" aria-live="polite">
            {consulta.isError ? (
              <p className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
                No pudimos consultar el código: {consulta.error.message}
              </p>
            ) : null}
            {consulta.isSuccess && !consulta.data ? (
              <p className="rounded-2xl bg-muted px-4 py-3 text-sm">
                No encontramos ninguna constancia con el código <strong>{consulta.variables}</strong>.
              </p>
            ) : null}
            {consulta.isSuccess && consulta.data ? (
              <div className="rounded-2xl border border-border p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <BadgeCheck className="size-5 text-success" />
                  <p className="font-semibold">Constancia verificada</p>
                  <EstadoBadge estado={consulta.data.estado} className="ml-auto" />
                </div>
                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">Código</dt>
                    <dd className="font-semibold">{consulta.data.codigo_verificacion}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Número</dt>
                    <dd className="font-semibold">{consulta.data.numero_correlativo ?? "—"}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-muted-foreground">Taller</dt>
                    <dd className="font-semibold">{consulta.data.taller_titulo ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Edición</dt>
                    <dd className="font-semibold">{consulta.data.edicion_codigo ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Horas acreditadas</dt>
                    <dd className="font-semibold">{consulta.data.horas_acreditadas ?? "—"}</dd>
                  </div>
                </dl>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
