import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { Award, Ban, Check, CircleDollarSign, TimerReset, X } from "lucide-react";
import { useState } from "react";

import { DialogoMotivo } from "@/components/bb/DialogoMotivo";
import { Limite } from "@/components/bb/Limite";
import { TablaDatos, type ColumnaExtra } from "@/components/bb/TablaDatos";
import { TablaGestion } from "@/components/bb/TablaGestion";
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
import { useOperacion } from "@/hooks/use-operacion";
import {
  ESTADOS_ACTIVOS,
  llamarRpc,
  nombrePersona,
  nuevoComando,
  tablaOpcionalQuery,
  tablaQuery,
  totalPagado,
} from "@/lib/datos";
import { dinero, NOMBRE_ROL, numero, texto, type Fila } from "@/lib/dominio";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

const CONCEPTOS = ["Seña", "Saldo", "Devolución", "Crédito"];
const MEDIOS = ["Transferencia", "Efectivo", "Tarjeta", "Crédito interno"];
const SELECT = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";

const PESTANAS = [
  { id: "ediciones", titulo: "Ediciones", soloAdmin: false },
  { id: "caja", titulo: "Caja y pagos", soloAdmin: false },
  { id: "constancias", titulo: "Constancias", soloAdmin: false },
  { id: "espera", titulo: "Lista de espera", soloAdmin: false },
  { id: "auditoria", titulo: "Auditoría", soloAdmin: false },
  { id: "reglas", titulo: "Reglas", soloAdmin: true },
  { id: "liquidaciones", titulo: "Liquidaciones", soloAdmin: true },
] as const;

export const Route = createFileRoute("/_authenticated/gestion")({
  validateSearch: (s: Record<string, unknown>): { tab?: string } =>
    typeof s["tab"] === "string" ? { tab: s["tab"] } : {},
  beforeLoad: ({ context }) => {
    if (context.rol !== "coordinacion" && context.rol !== "administracion")
      throw redirect({ to: "/panel" });
  },
  head: () => ({ meta: [{ title: "Gestión · Big Bang Nature Stays" }, { name: "robots", content: "noindex" }] }),
  component: Gestion,
});

function Gestion() {
  const { rol } = Route.useRouteContext();
  const esAdmin = rol === "administracion";
  const pestanas = PESTANAS.filter((p) => esAdmin || !p.soloAdmin);
  const pedida = Route.useSearch().tab;
  const tab = pestanas.some((p) => p.id === pedida) ? pedida : "ediciones";

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-terracota-profundo">
        Panel de {rol ? NOMBRE_ROL[rol].toLowerCase() : "gestión"}
      </p>
      <h1 className="mt-2 text-3xl font-semibold text-primary sm:text-4xl">Gestión</h1>
      <nav className="mt-6 flex gap-1 overflow-x-auto rounded-full border border-border bg-card p-1 text-sm" aria-label="Secciones">
        {pestanas.map((p) => (
          <Link
            key={p.id}
            to="/gestion"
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
      <div className="mt-8 space-y-10">
        {tab === "ediciones" ? <Ediciones /> : null}
        {tab === "caja" ? <Caja /> : null}
        {tab === "constancias" ? <Constancias /> : null}
        {tab === "espera" ? <Espera /> : null}
        {tab === "auditoria" ? <Auditoria /> : null}
        {tab === "reglas" && esAdmin ? (
          <Limite>
            <TablaGestion
              tabla="configuracion_reglas"
              titulo="Reglas del negocio"
              descripcion="Porcentaje de seña, plazos y porcentajes de devolución. Solo administración puede cambiarlas."
              editable
            />
          </Limite>
        ) : null}
        {tab === "liquidaciones" && esAdmin ? (
          <Limite>
            <TablaGestion
              tabla="liquidaciones"
              titulo="Liquidaciones de honorarios"
              descripcion="Cierra un período agregando su liquidación; una ya cerrada solo se corrige pasándola a Ajustada."
              primero={["periodo", "tallerista_id", "sesiones_dictadas", "valor_sesion_aplicado", "total_liquidado", "estado"]}
              editable
              creable
              plantillaBase={{
                id: "",
                tallerista_id: "",
                periodo: "",
                sesiones_dictadas: 0,
                valor_sesion_aplicado: 0,
                total_liquidado: 0,
                estado: "",
              }}
            />
          </Limite>
        ) : null}
      </div>
    </div>
  );
}

function Ediciones() {
  return (
    <>
      <Limite>
        <TablaGestion
          tabla="ediciones"
          titulo="Ediciones"
          descripcion="Fechas, cupos, precios y estado de cada edición."
          primero={["codigo", "estado", "fecha_inicio", "fecha_fin", "cupo_total", "domos_bloqueados_cant"]}
          editable
        />
      </Limite>
      <Limite>
        <TablaGestion
          tabla="edicion_domos"
          titulo="Domos bloqueados"
          descripcion="Domos reservados para cada edición."
          primero={["edicion_id", "domo_numero"]}
          creable
          eliminable
          plantillaBase={{ edicion_id: "", domo_numero: 0 }}
        />
      </Limite>
      <Limite>
        <TablaGestion
          tabla="sesiones"
          titulo="Sesiones"
          descripcion="Programa de cada edición: horario, tallerista y estado."
          primero={["edicion_id", "numero_sesion", "titulo", "inicio", "fin", "estado"]}
          editable
          creable
          plantillaBase={{
            id: "",
            edicion_id: "",
            numero_sesion: 0,
            titulo: "",
            espacio_id: "",
            tallerista_id: "",
            inicio: "",
            fin: "",
            estado: "",
            motivo_suspension: "",
          }}
        />
      </Limite>
    </>
  );
}

function Espera() {
  const extras = useColumnasPersona();
  return (
    <Limite>
      <TablaGestion
        tabla="lista_espera"
        titulo="Lista de espera"
        descripcion="Personas esperando una plaza, en orden de posición."
        primero={["edicion_id", "posicion", "estado", "con_alojamiento", "oferta_enviada_at", "oferta_vence_at"]}
        extras={extras}
        editable
      />
    </Limite>
  );
}

/** Columna con el nombre de la persona, cuando la base deja leer los perfiles. */
function useColumnasPersona(): ColumnaExtra[] {
  const { data: perfiles } = useSuspenseQuery(tablaOpcionalQuery("perfiles"));
  return [
    {
      titulo: "Participante",
      render: (f) => <span className="font-medium">{nombrePersona(perfiles, f["participante_id"])}</span>,
    },
  ];
}

function Caja() {
  const [resultado, setResultado] = useState<string | null>(null);
  const vencimientos = useOperacion(
    () => llamarRpc("rpc_procesar_vencimientos", {}),
    "Vencimientos procesados",
    (data) => setResultado(JSON.stringify(data, null, 2)),
  );
  return (
    <>
      <section className="grid gap-4 rounded-3xl bg-primary p-6 text-primary-foreground sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold">Vencimientos</h2>
          <p className="mt-1 text-sm opacity-85">
            Vence las pre-inscripciones sin seña fuera de plazo y las ofertas de lista de espera caducadas,
            liberando sus plazas.
          </p>
          {resultado ? (
            <pre className="mt-3 max-h-40 overflow-auto rounded-xl bg-primary-foreground/10 p-3 text-xs">{resultado}</pre>
          ) : null}
        </div>
        <Button
          variant="secondary"
          disabled={vencimientos.isPending}
          onClick={() => {
            if (window.confirm("¿Procesar los vencimientos ahora?")) vencimientos.mutate(undefined);
          }}
        >
          <TimerReset /> {vencimientos.isPending ? "Procesando…" : "Procesar vencimientos"}
        </Button>
      </section>
      <Limite>
        <Inscripciones modo="caja" />
      </Limite>
      <Limite>
        <Pagos />
      </Limite>
    </>
  );
}

function Inscripciones({ modo }: { modo: "caja" | "constancias" }) {
  const { data: inscripciones } = useSuspenseQuery(tablaQuery("inscripciones"));
  const { data: pagos } = useSuspenseQuery(tablaQuery("pagos"));
  const extras = useColumnasPersona();
  const [cobrando, setCobrando] = useState<Fila | null>(null);

  const emitir = useOperacion(
    (f: Fila) =>
      llamarRpc("rpc_emitir_constancia", { p_command_id: nuevoComando(), p_inscripcion_id: f["id"] }),
    "Constancia emitida",
  );

  const filas =
    modo === "caja"
      ? inscripciones
      : inscripciones.filter((i) => ["Confirmada", "Saldo pagado"].includes(String(i["estado"])));

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-xl font-semibold">
          {modo === "caja" ? "Inscripciones" : "Inscripciones que pueden recibir constancia"}
        </h2>
        <p className="text-sm text-muted-foreground">
          {modo === "caja"
            ? "Al registrar la seña se genera el recibo correlativo y se ocupa el cupo o el domo."
            : "La emisión comprueba asistencia mínima y obra entregada antes de generar el código."}
        </p>
      </div>
      <TablaDatos
        filas={filas}
        primero={["id", "edicion_id", "estado", "con_alojamiento", "domo_numero", "precio_congelado", "sena_exigida", "vence_preinscripcion_at", "obra_entregada"]}
        ocultar={["participante_id", "preferencias_comida", "contacto_emergencia", "edicion_destino_id", "cedida_a_nombre", "cedida_a_documento"]}
        extras={[
          ...extras,
          { titulo: "Pagado", render: (f) => dinero(totalPagado(pagos, f["id"])) },
        ]}
        acciones={(f) =>
          modo === "caja" ? (
            ESTADOS_ACTIVOS.includes(String(f["estado"])) ? (
              <Button size="sm" onClick={() => setCobrando(f)}>
                <CircleDollarSign /> Registrar pago / seña
              </Button>
            ) : null
          ) : (
            <Button size="sm" disabled={emitir.isPending} onClick={() => emitir.mutate(f)}>
              <Award /> Emitir constancia
            </Button>
          )
        }
      />
      {cobrando ? (
        <DialogoPago
          inscripcion={cobrando}
          pagado={totalPagado(pagos, cobrando["id"])}
          alCerrar={() => setCobrando(null)}
        />
      ) : null}
    </section>
  );
}

function DialogoPago({ inscripcion, pagado, alCerrar }: { inscripcion: Fila; pagado: number; alCerrar: () => void }) {
  const esSena = inscripcion["estado"] === "Pre-inscripción";
  const precio = numero(inscripcion["precio_congelado"]) ?? 0;
  const sugerido = esSena ? (numero(inscripcion["sena_exigida"]) ?? 0) : Math.max(0, precio - pagado);
  const [concepto, setConcepto] = useState(esSena ? "Seña" : "Saldo");
  const [medio, setMedio] = useState("Transferencia");
  const [monto, setMonto] = useState(sugerido > 0 ? String(sugerido) : "");

  const registrar = useOperacion(
    () =>
      llamarRpc("rpc_registrar_pago", {
        p_command_id: nuevoComando(),
        p_inscripcion_id: inscripcion["id"],
        p_concepto: concepto,
        p_medio: medio,
        p_monto: Number(monto),
        p_revision_esperada: numero(inscripcion["revision"]) ?? undefined,
      }),
    "Pago registrado",
    alCerrar,
  );

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && alCerrar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Registrar pago / seña</DialogTitle>
          <DialogDescription>
            Inscripción {texto(inscripcion["id"])} · precio {dinero(precio)} · pagado {dinero(pagado)}
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (Number(monto) > 0) registrar.mutate(undefined);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="concepto">Concepto</Label>
            <select id="concepto" className={SELECT} value={concepto} onChange={(e) => setConcepto(e.target.value)}>
              {CONCEPTOS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="medio">Medio de pago</Label>
            <select id="medio" className={SELECT} value={medio} onChange={(e) => setMedio(e.target.value)}>
              {MEDIOS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="monto">Monto</Label>
            <Input id="monto" type="number" min="0.01" step="0.01" required value={monto} onChange={(e) => setMonto(e.target.value)} />
          </div>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={alCerrar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={registrar.isPending}>
              {registrar.isPending ? "Registrando…" : "Registrar y emitir recibo"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Pagos() {
  const { data: pagos } = useSuspenseQuery(tablaQuery("pagos"));
  const [anulando, setAnulando] = useState<Fila | null>(null);
  const anular = useOperacion(
    (motivo: string) =>
      llamarRpc("rpc_anular_pago", {
        p_command_id: nuevoComando(),
        p_pago_id: anulando?.["id"],
        p_motivo: motivo,
      }),
    "Pago anulado",
    () => setAnulando(null),
  );
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-xl font-semibold">Pagos y recibos</h2>
        <p className="text-sm text-muted-foreground">Un pago no se borra: se anula con motivo y queda en el historial.</p>
      </div>
      <TablaDatos
        filas={pagos}
        primero={["numero_recibo", "inscripcion_id", "concepto", "medio", "monto", "fecha_pago", "anulado", "motivo_anulacion"]}
        ocultar={["registrado_por"]}
        acciones={(f) =>
          f["anulado"] === true ? null : (
            <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setAnulando(f)}>
              <Ban /> Anular pago
            </Button>
          )
        }
      />
      {anulando ? (
        <DialogoMotivo
          titulo={`Anular recibo ${texto(anulando["numero_recibo"])}`}
          descripcion={`Pago de ${dinero(anulando["monto"])} por ${texto(anulando["concepto"])}. La anulación queda registrada en auditoría.`}
          confirmar="Anular pago"
          pendiente={anular.isPending}
          alConfirmar={(m) => anular.mutate(m)}
          alCerrar={() => setAnulando(null)}
        />
      ) : null}
    </section>
  );
}

function Constancias() {
  return (
    <>
      <Limite>
        <Inscripciones modo="constancias" />
      </Limite>
      <Limite>
        <ConstanciasEmitidas />
      </Limite>
    </>
  );
}

function ConstanciasEmitidas() {
  const { data: constancias } = useSuspenseQuery(tablaQuery("constancias"));
  const [revocando, setRevocando] = useState<Fila | null>(null);
  const revocar = useOperacion(
    (motivo: string) =>
      llamarRpc("rpc_revocar_constancia", {
        p_command_id: nuevoComando(),
        p_constancia_id: revocando?.["id"],
        p_motivo: motivo,
      }),
    "Constancia revocada",
    () => setRevocando(null),
  );
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">Constancias</h2>
      <TablaDatos
        filas={constancias}
        primero={["numero_correlativo", "codigo_verificacion", "inscripcion_id", "estado", "horas_acreditadas", "asistencia_pct", "emitida_at"]}
        acciones={(f) =>
          f["estado"] === "Emitida" ? (
            <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setRevocando(f)}>
              <Ban /> Revocar
            </Button>
          ) : null
        }
      />
      {revocando ? (
        <DialogoMotivo
          titulo={`Revocar constancia ${texto(revocando["numero_correlativo"])}`}
          descripcion="El verificador público la mostrará como revocada."
          confirmar="Revocar constancia"
          pendiente={revocar.isPending}
          alConfirmar={(m) => revocar.mutate(m)}
          alCerrar={() => setRevocando(null)}
        />
      ) : null}
    </section>
  );
}

function Auditoria() {
  return (
    <>
      <Limite>
        <Propuestas />
      </Limite>
      <Limite>
        <TablaGestion
          tabla="eventos_dominio"
          titulo="Eventos de dominio"
          descripcion="Cada cambio de estado, con su efecto, motivo y autor."
          primero={["created_at", "entidad", "entidad_id", "estado_anterior", "estado_nuevo", "efecto", "motivo"]}
        />
      </Limite>
      <Limite>
        <TablaGestion
          tabla="comandos_log"
          titulo="Registro de comandos"
          descripcion="Operaciones recibidas, su resultado y la revisión esperada."
          primero={["created_at", "tipo", "entidad", "entidad_id", "estado", "revision_esperada", "resultado"]}
        />
      </Limite>
    </>
  );
}

function Propuestas() {
  const { user } = Route.useRouteContext();
  const { data: propuestas } = useSuspenseQuery(tablaQuery("propuestas_cambio"));
  const [decision, setDecision] = useState<{ fila: Fila; estado: "Aprobada" | "Rechazada" } | null>(null);
  const decidir = useOperacion(
    async (motivo: string) => {
      if (!decision) return null;
      const { data, error } = await supabase
        .from("propuestas_cambio")
        .update({ estado: decision.estado, decisor_id: user.id, decision_motivo: motivo })
        .eq("id", decision.fila["id"])
        .select("id");
      if (error) throw new Error(error.message);
      if ((data ?? []).length === 0) throw new Error("La base de datos no permitió el cambio con tu rol.");
      return null;
    },
    "Propuesta resuelta",
    () => setDecision(null),
  );
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-xl font-semibold">Propuestas de cambio</h2>
        <p className="text-sm text-muted-foreground">Cambios solicitados que esperan aprobación o rechazo.</p>
      </div>
      <TablaDatos
        filas={propuestas}
        primero={["entidad", "entidad_id", "estado", "cambios_solicitados", "motivo", "decision_motivo"]}
        acciones={(f) =>
          f["estado"] === "Pendiente" ? (
            <>
              <Button size="sm" onClick={() => setDecision({ fila: f, estado: "Aprobada" })}>
                <Check /> Aprobar
              </Button>
              <Button size="sm" variant="outline" onClick={() => setDecision({ fila: f, estado: "Rechazada" })}>
                <X /> Rechazar
              </Button>
            </>
          ) : null
        }
      />
      {decision ? (
        <DialogoMotivo
          titulo={decision.estado === "Aprobada" ? "Aprobar propuesta" : "Rechazar propuesta"}
          descripcion={`Cambio sobre ${texto(decision.fila["entidad"])} ${texto(decision.fila["entidad_id"])}.`}
          confirmar={decision.estado === "Aprobada" ? "Aprobar" : "Rechazar"}
          tono={decision.estado === "Aprobada" ? "default" : "destructive"}
          pendiente={decidir.isPending}
          alConfirmar={(m) => decidir.mutate(m)}
          alCerrar={() => setDecision(null)}
        />
      ) : null}
    </section>
  );
}
