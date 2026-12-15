import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { Award, Printer, Tent } from "lucide-react";
import { useState } from "react";

import { EstadoBadge } from "@/components/bb/EstadoBadge";
import { Limite } from "@/components/bb/Limite";
import { Isotipo } from "@/components/bb/Marca";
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
import { useOperacion } from "@/hooks/use-operacion";
import {
  agendaQuery,
  llamarRpc,
  nuevoComando,
  tablaOpcionalQuery,
  tablaQuery,
  totalPagado,
  type EdicionAgenda,
} from "@/lib/datos";
import {
  diasHasta,
  dinero,
  estimarDevolucion,
  fecha,
  fechaHora,
  numero,
  rangoFechas,
  resumirResultado,
  texto,
  type Fila,
  type ReglasDevolucion,
} from "@/lib/dominio";

const CANCELABLES = ["Pre-inscripción", "Confirmada", "Saldo pagado", "En lista de espera", "Oferta enviada"];

export const Route = createFileRoute("/_authenticated/participante")({
  beforeLoad: ({ context }) => {
    if (context.rol !== "participante") throw redirect({ to: "/panel" });
  },
  head: () => ({ meta: [{ title: "Mis inscripciones · Big Bang Nature Stays" }, { name: "robots", content: "noindex" }] }),
  component: Portal,
});

function Portal() {
  const { perfil, user } = Route.useRouteContext();
  const nombre = texto(perfil?.["nombre_completo"] ?? user.user_metadata["nombre_completo"], user.email ?? "");
  const credito = numero(perfil?.["credito_favor"]);
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-terracota-profundo">Portal del participante</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-primary sm:text-4xl">Mis inscripciones</h1>
          <p className="mt-1 text-muted-foreground">Hola, {nombre}.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {credito ? (
            <span className="rounded-full bg-success/10 px-3 py-1.5 text-sm font-semibold text-success">
              Crédito a favor: {dinero(credito)}
            </span>
          ) : null}
          <Button asChild variant="outline">
            <Link to="/" hash="agenda">
              Buscar otro taller
            </Link>
          </Button>
        </div>
      </div>
      <div className="mt-8">
        <Limite>
          <Lista nombre={nombre} />
        </Limite>
      </div>
    </div>
  );
}

function Lista({ nombre }: { nombre: string }) {
  const { data: inscripciones } = useSuspenseQuery(tablaQuery("inscripciones"));
  const { data: pagos } = useSuspenseQuery(tablaQuery("pagos"));
  const { data: constancias } = useSuspenseQuery(tablaQuery("constancias"));
  const { data: agenda } = useSuspenseQuery(agendaQuery);
  const { data: domos } = useSuspenseQuery(tablaOpcionalQuery("domos"));

  if (inscripciones.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-border bg-card px-6 py-14 text-center">
        <p className="font-display text-xl font-semibold">Todavía no tienes inscripciones</p>
        <p className="mt-1 text-sm text-muted-foreground">Elige una edición publicada en la agenda para empezar.</p>
        <Button asChild className="mt-5">
          <Link to="/" hash="agenda">
            Ver la agenda
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {inscripciones.map((i) => (
        <TarjetaInscripcion
          key={String(i["id"])}
          inscripcion={i}
          edicion={agenda.find((e) => e.edicion_id === i["edicion_id"])}
          pagos={pagos.filter((p) => p["inscripcion_id"] === i["id"])}
          constancias={constancias.filter((c) => c["inscripcion_id"] === i["id"])}
          domo={domos.find((d) => d["numero"] === i["domo_numero"])}
          nombre={nombre}
        />
      ))}
    </div>
  );
}

type TarjetaProps = {
  inscripcion: Fila;
  edicion: EdicionAgenda | undefined;
  pagos: Fila[];
  constancias: Fila[];
  domo: Fila | undefined;
  nombre: string;
};

function TarjetaInscripcion({ inscripcion: i, edicion, pagos, constancias, domo, nombre }: TarjetaProps) {
  const [cancelando, setCancelando] = useState(false);
  const [constancia, setConstancia] = useState<Fila | null>(null);
  const estado = texto(i["estado"]);
  const pagado = totalPagado(pagos, i["id"]);
  const precio = numero(i["precio_congelado"]);
  const vence = i["vence_preinscripcion_at"];
  const horasVence =
    typeof vence === "string" ? Math.round((new Date(vence).getTime() - Date.now()) / 3_600_000) : null;

  return (
    <article className="rounded-3xl border border-border bg-card p-6 shadow-suave">
      <div className="flex flex-wrap items-center gap-2">
        <EstadoBadge estado={estado} />
        <span className="text-xs font-medium text-muted-foreground">
          {edicion?.edicion_codigo ?? texto(i["edicion_id"])} · {texto(i["id"])}
        </span>
      </div>
      <h2 className="mt-3 text-2xl font-semibold text-primary">
        {edicion?.taller_titulo ?? `Edición ${texto(i["edicion_id"])}`}
      </h2>
      {edicion ? (
        <p className="mt-1 text-sm text-muted-foreground">{rangoFechas(edicion.fecha_inicio, edicion.fecha_fin)}</p>
      ) : null}

      {estado === "Pre-inscripción" && typeof vence === "string" ? (
        <p className="mt-4 rounded-2xl bg-warning/10 px-4 py-3 text-sm text-warning">
          <strong>Tu reserva vence el {fechaHora(vence)}</strong>
          {horasVence !== null && horasVence > 0 ? ` (en ${horasVence} h)` : ""}. Paga la seña de{" "}
          {dinero(i["sena_exigida"])} antes de esa fecha para confirmarla.
        </p>
      ) : null}

      <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-muted-foreground">Alojamiento</dt>
          <dd className="flex items-center gap-1.5 font-semibold">
            {i["con_alojamiento"] === true ? (
              <>
                <Tent className="size-4 text-terracota-profundo" />
                {i["domo_numero"] != null
                  ? `Domo ${texto(domo?.["nombre"], `N.º ${texto(i["domo_numero"])}`)}`
                  : "Domo por asignar"}
              </>
            ) : (
              "Sin alojamiento"
            )}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Precio</dt>
          <dd className="font-semibold">{dinero(precio)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Pagado</dt>
          <dd className="font-semibold">{dinero(pagado)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Saldo</dt>
          <dd className="font-semibold">{precio === null ? "—" : dinero(Math.max(0, precio - pagado))}</dd>
        </div>
      </dl>

      <div className="mt-6">
        <h3 className="text-base font-semibold">Historial de pagos</h3>
        {pagos.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Aún no hay pagos registrados.</p>
        ) : (
          <ul className="mt-2 divide-y divide-border rounded-2xl border border-border text-sm">
            {pagos.map((p) => (
              <li key={String(p["id"])} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="font-medium">
                    {texto(p["concepto"])} · {texto(p["medio"])}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    Recibo {texto(p["numero_recibo"])} · {fechaHora(p["fecha_pago"])}
                  </p>
                  {p["anulado"] === true ? (
                    <p className="text-xs text-destructive">Anulado: {texto(p["motivo_anulacion"])}</p>
                  ) : null}
                </div>
                <p className={p["anulado"] === true ? "font-semibold text-muted-foreground line-through" : "font-semibold"}>
                  {dinero(p["monto"])}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      {constancias.length > 0 ? (
        <div className="mt-6">
          <h3 className="text-base font-semibold">Constancias</h3>
          <ul className="mt-2 space-y-2">
            {constancias.map((c) => (
              <li
                key={String(c["id"])}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-muted px-4 py-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    <Award className="size-4 shrink-0 text-terracota-profundo" />
                    N.º {texto(c["numero_correlativo"])} <EstadoBadge estado={c["estado"]} />
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Código {texto(c["codigo_verificacion"])} · {texto(c["horas_acreditadas"])} h
                  </p>
                </div>
                {c["estado"] === "Emitida" ? (
                  <Button size="sm" variant="outline" onClick={() => setConstancia(c)}>
                    Ver y descargar
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {CANCELABLES.includes(estado) ? (
        <div className="mt-6 border-t border-border pt-4">
          <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setCancelando(true)}>
            Cancelar inscripción
          </Button>
        </div>
      ) : null}

      {cancelando ? (
        <DialogoCancelar inscripcion={i} edicion={edicion} pagado={pagado} alCerrar={() => setCancelando(false)} />
      ) : null}
      {constancia ? (
        <DialogoConstancia constancia={constancia} edicion={edicion} nombre={nombre} alCerrar={() => setConstancia(null)} />
      ) : null}
    </article>
  );
}

function DialogoCancelar({
  inscripcion,
  edicion,
  pagado,
  alCerrar,
}: {
  inscripcion: Fila;
  edicion: EdicionAgenda | undefined;
  pagado: number;
  alCerrar: () => void;
}) {
  const [credito, setCredito] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [resultado, setResultado] = useState<string | null>(null);
  const reglas = useQuery(tablaOpcionalQuery("configuracion_reglas")).data?.[0] as
    | (Fila & Partial<ReglasDevolucion>)
    | undefined;
  const dias = edicion ? diasHasta(edicion.fecha_inicio) : null;

  const estimacion =
    reglas &&
    dias !== null &&
    typeof reglas.devolucion_mas_15d_pct === "number" &&
    typeof reglas.devolucion_7_a_15d_pct === "number" &&
    typeof reglas.credito_7_a_15d_pct === "number"
      ? estimarDevolucion(
          pagado,
          dias,
          {
            devolucion_mas_15d_pct: reglas.devolucion_mas_15d_pct,
            devolucion_7_a_15d_pct: reglas.devolucion_7_a_15d_pct,
            credito_7_a_15d_pct: reglas.credito_7_a_15d_pct,
          },
          credito,
        )
      : null;

  const cancelar = useOperacion(
    () =>
      llamarRpc("rpc_cancelar_inscripcion", {
        p_command_id: nuevoComando(),
        p_inscripcion_id: inscripcion["id"],
        p_motivo: motivo.trim() || "Cancelación solicitada por el participante",
        p_preferir_credito: credito,
      }),
    "Inscripción cancelada",
    (data) => setResultado(resumirResultado(data) || "La cancelación quedó registrada."),
  );

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && alCerrar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancelar inscripción</DialogTitle>
          <DialogDescription>
            {edicion?.taller_titulo ?? texto(inscripcion["edicion_id"])}
            {edicion ? ` · inicia el ${fecha(edicion.fecha_inicio)}` : ""}
          </DialogDescription>
        </DialogHeader>

        {resultado ? (
          <>
            <p className="rounded-2xl bg-success/10 px-4 py-3 text-sm text-success">{resultado}</p>
            <DialogFooter>
              <Button onClick={alCerrar}>Cerrar</Button>
            </DialogFooter>
          </>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              cancelar.mutate(undefined);
            }}
          >
            <div className="rounded-2xl bg-muted p-4 text-sm">
              <p className="font-semibold">Cálculo de devolución</p>
              <dl className="mt-2 space-y-1">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Días hasta el inicio</dt>
                  <dd className="font-medium">
                    {dias === null ? "—" : dias < 0 ? "La edición ya comenzó" : `${dias} días`}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Pagado hasta hoy</dt>
                  <dd className="font-medium">{dinero(pagado)}</dd>
                </div>
                {estimacion ? (
                  <div className="flex justify-between gap-3 border-t border-border pt-2">
                    <dt className="text-muted-foreground">
                      {estimacion.tipo === "credito"
                        ? `Crédito a favor estimado (${estimacion.porcentaje}%)`
                        : estimacion.tipo === "devolucion"
                          ? `Devolución estimada (${estimacion.porcentaje}%)`
                          : "Con menos de 7 días no corresponde devolución"}
                    </dt>
                    <dd className="font-semibold">{dinero(estimacion.monto)}</dd>
                  </div>
                ) : null}
              </dl>
              <p className="mt-3 text-xs text-muted-foreground">
                {estimacion
                  ? "Es una estimación con las reglas vigentes; el importe definitivo se calcula al confirmar."
                  : "El importe se calcula al confirmar, según los días que faltan y las reglas vigentes."}
              </p>
            </div>

            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-0.5 size-4 accent-primary" checked={credito} onChange={(e) => setCredito(e.target.checked)} />
              <span>Prefiero crédito a favor para otro taller en lugar de devolución.</span>
            </label>

            <div className="space-y-1.5">
              <Label htmlFor="motivo-cancelacion">Motivo (opcional)</Label>
              <Textarea id="motivo-cancelacion" rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={alCerrar}>
                Conservar mi lugar
              </Button>
              <Button type="submit" variant="destructive" disabled={cancelar.isPending}>
                {cancelar.isPending ? "Cancelando…" : "Confirmar cancelación"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function DialogoConstancia({
  constancia: c,
  edicion,
  nombre,
  alCerrar,
}: {
  constancia: Fila;
  edicion: EdicionAgenda | undefined;
  nombre: string;
  alCerrar: () => void;
}) {
  return (
    <Dialog open onOpenChange={(abierto) => !abierto && alCerrar()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader className="print:hidden">
          <DialogTitle>Constancia de participación</DialogTitle>
          <DialogDescription>Imprímela o guárdala como PDF desde el cuadro de impresión.</DialogDescription>
        </DialogHeader>
        <div className="zona-impresion rounded-2xl border-2 border-primary/20 bg-background p-8 text-center">
          <Isotipo className="mx-auto size-12" />
          <p className="mt-3 text-xs font-semibold uppercase tracking-[0.24em] text-terracota-profundo">
            Big Bang Nature Stays
          </p>
          <p className="mt-6 text-sm text-muted-foreground">Se deja constancia de que</p>
          <p className="mt-1 font-display text-3xl font-semibold text-primary">{nombre}</p>
          <p className="mt-4 text-sm text-muted-foreground">participó del taller</p>
          <p className="mt-1 font-display text-xl font-semibold">
            {edicion?.taller_titulo ?? "Taller Big Bang Nature Stays"}
          </p>
          {edicion ? (
            <p className="mt-1 text-sm text-muted-foreground">
              Edición {edicion.edicion_codigo} · {rangoFechas(edicion.fecha_inicio, edicion.fecha_fin)}
            </p>
          ) : null}
          <p className="mt-4 text-sm">
            Horas acreditadas: <strong>{texto(c["horas_acreditadas"])}</strong>
            {c["asistencia_pct"] != null ? ` · Asistencia: ${texto(c["asistencia_pct"])}%` : ""}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-x-8 gap-y-1 border-t border-border pt-4 text-xs text-muted-foreground">
            <span>Constancia N.º {texto(c["numero_correlativo"])}</span>
            <span>Código de verificación: {texto(c["codigo_verificacion"])}</span>
            {c["emitida_at"] ? <span>Emitida el {fecha(c["emitida_at"])}</span> : null}
          </div>
        </div>
        <DialogFooter className="print:hidden">
          <Button variant="outline" onClick={alCerrar}>
            Cerrar
          </Button>
          <Button onClick={() => window.print()}>
            <Printer /> Imprimir o guardar PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
