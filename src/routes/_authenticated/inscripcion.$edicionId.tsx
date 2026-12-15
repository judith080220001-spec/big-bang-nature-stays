import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, redirect, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";

import { EstadoBadge } from "@/components/bb/EstadoBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useOperacion } from "@/hooks/use-operacion";
import { agendaQuery, llamarRpc, nuevoComando } from "@/lib/datos";
import { dinero, puedeInscribirse, rangoFechas } from "@/lib/dominio";
import { cn } from "@/lib/utils";

const COMIDAS = ["Sin restricciones", "Vegetariana", "Vegana", "Sin gluten", "Otra"];

export const Route = createFileRoute("/_authenticated/inscripcion/$edicionId")({
  beforeLoad: ({ context }) => {
    if (context.rol !== "participante") throw redirect({ to: "/panel" });
  },
  loader: async ({ context, params }) => {
    const agenda = await context.queryClient.ensureQueryData(agendaQuery);
    if (!agenda.some((e) => e.edicion_id === params.edicionId)) throw notFound();
  },
  head: () => ({ meta: [{ title: "Pre-inscripción · Big Bang Nature Stays" }, { name: "robots", content: "noindex" }] }),
  component: Inscripcion,
  errorComponent: ({ error }) => (
    <p className="mx-auto max-w-xl px-4 py-20 text-center text-destructive">
      {error instanceof Error ? error.message : "No pudimos cargar la edición."}
    </p>
  ),
  notFoundComponent: () => (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-2xl font-semibold">No encontramos esa edición</h1>
      <Button asChild className="mt-6">
        <Link to="/">Volver a la agenda</Link>
      </Button>
    </div>
  ),
});

function Inscripcion() {
  const { edicionId } = Route.useParams();
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const { data: agenda } = useSuspenseQuery(agendaQuery);
  const edicion = agenda.find((e) => e.edicion_id === edicionId);

  const [conDomo, setConDomo] = useState(false);
  const [comida, setComida] = useState("Sin restricciones");
  const [detalleComida, setDetalleComida] = useState("");
  const [contactoNombre, setContactoNombre] = useState("");
  const [contactoTelefono, setContactoTelefono] = useState("");
  const [imagen, setImagen] = useState(false);

  const crear = useOperacion(
    () =>
      llamarRpc(
        "rpc_crear_inscripcion",
        {
          p_command_id: nuevoComando(),
          p_edicion_id: edicionId,
          p_con_alojamiento: conDomo,
          p_preferencias_comida: detalleComida.trim() ? `${comida}: ${detalleComida.trim()}` : comida,
          p_contacto_emergencia: `${contactoNombre.trim()} · ${contactoTelefono.trim()}`,
          p_consentimiento_imagen: imagen,
          p_revision_esperada: edicion?.revision ?? undefined,
        },
        {
          p_participante_id: user.id,
          p_simular_error_intermedio: false,
        },
      ),
    "Pre-inscripción creada",
    () => void navigate({ to: "/participante" }),
  );

  if (!edicion) return null;
  const abierta = puedeInscribirse(edicion.estado);
  const hayDomo = edicion.precio_con_alojamiento !== null && edicion.plazas_alojamiento_libres > 0;
  const haySinDomo = edicion.precio_sin_alojamiento !== null && edicion.plazas_sin_alojamiento_libres > 0;
  const precio = conDomo ? edicion.precio_con_alojamiento : edicion.precio_sin_alojamiento;

  const opciones = [
    {
      valor: false,
      titulo: "Sin alojamiento",
      precio: edicion.precio_sin_alojamiento,
      libres: edicion.plazas_sin_alojamiento_libres,
      disponible: haySinDomo,
    },
    {
      valor: true,
      titulo: "Con alojamiento en domo",
      precio: edicion.precio_con_alojamiento,
      libres: edicion.plazas_alojamiento_libres,
      disponible: hayDomo,
    },
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Volver a la agenda
      </Link>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <EstadoBadge estado={edicion.estado} />
        <span className="text-xs font-medium text-muted-foreground">{edicion.edicion_codigo}</span>
      </div>
      <h1 className="mt-3 text-3xl font-semibold text-primary sm:text-4xl">{edicion.taller_titulo}</h1>
      <p className="mt-1 text-muted-foreground">
        {rangoFechas(edicion.fecha_inicio, edicion.fecha_fin)}
        {edicion.tallerista_nombre ? ` · con ${edicion.tallerista_nombre}` : ""}
      </p>

      {!abierta ? (
        <p className="mt-8 rounded-2xl bg-muted p-5 text-sm">
          Esta edición no está publicada, así que no admite nuevas inscripciones.
        </p>
      ) : (
        <form
          className="mt-8 space-y-8 rounded-3xl border border-border bg-card p-6 shadow-suave sm:p-8"
          onSubmit={(e) => {
            e.preventDefault();
            crear.mutate(undefined);
          }}
        >
          <fieldset>
            <legend className="font-display text-xl font-semibold">Alojamiento</legend>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {opciones.map((o) => (
                <label
                  key={o.titulo}
                  className={cn(
                    "block cursor-pointer rounded-2xl border p-4 transition-colors",
                    conDomo === o.valor ? "border-primary bg-accent" : "border-border",
                    !o.disponible && "cursor-not-allowed opacity-55",
                  )}
                >
                  <input
                    type="radio"
                    name="alojamiento"
                    className="sr-only"
                    checked={conDomo === o.valor}
                    disabled={!o.disponible}
                    onChange={() => setConDomo(o.valor)}
                  />
                  <span className="block font-semibold">{o.titulo}</span>
                  <span className="mt-1 block font-display text-2xl font-semibold text-primary">
                    {o.precio === null ? "No disponible" : dinero(o.precio)}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {o.precio === null ? "Esta edición no lo ofrece" : `${o.libres} plazas libres`}
                  </span>
                </label>
              ))}
            </div>
            {(conDomo ? !hayDomo : !haySinDomo) ? (
              <p className="mt-3 text-sm text-warning">
                No quedan plazas en esta modalidad. Puedes enviar la solicitud igualmente y la base de
                datos decidirá si entra en lista de espera.
              </p>
            ) : null}
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="font-display text-xl font-semibold">Preferencias de comida</legend>
            <div className="flex flex-wrap gap-2">
              {COMIDAS.map((c) => (
                <label
                  key={c}
                  className={cn(
                    "cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-medium",
                    comida === c ? "border-primary bg-primary text-primary-foreground" : "border-border",
                  )}
                >
                  <input type="radio" name="comida" className="sr-only" checked={comida === c} onChange={() => setComida(c)} />
                  {c}
                </label>
              ))}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="detalle-comida">Alergias o aclaraciones (opcional)</Label>
              <Textarea id="detalle-comida" rows={2} value={detalleComida} onChange={(e) => setDetalleComida(e.target.value)} />
            </div>
          </fieldset>

          <fieldset>
            <legend className="font-display text-xl font-semibold">Contacto de emergencia</legend>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="contacto-nombre">Nombre y vínculo</Label>
                <Input id="contacto-nombre" required value={contactoNombre} onChange={(e) => setContactoNombre(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contacto-telefono">Teléfono</Label>
                <Input id="contacto-telefono" type="tel" required value={contactoTelefono} onChange={(e) => setContactoTelefono(e.target.value)} />
              </div>
            </div>
          </fieldset>

          <label className="flex items-start gap-3 rounded-2xl bg-muted p-4 text-sm">
            <input type="checkbox" className="mt-0.5 size-4 accent-primary" checked={imagen} onChange={(e) => setImagen(e.target.checked)} />
            <span>
              <strong>Consentimiento de imagen.</strong> Autorizo el uso de fotos y videos del taller
              donde pueda aparecer. Es opcional y no afecta tu inscripción.
            </span>
          </label>

          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-t border-border pt-6">
            <div className="min-w-0">
              <p className="text-sm text-muted-foreground">Total de la modalidad elegida</p>
              <p className="font-display text-2xl font-semibold text-primary">{dinero(precio)}</p>
            </div>
            <Button type="submit" size="lg" disabled={crear.isPending}>
              {crear.isPending ? "Enviando…" : "Enviar pre-inscripción"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
