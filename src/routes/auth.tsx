import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { KeyRound } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSesion } from "@/hooks/use-sesion";
import { supabase } from "@/lib/supabase";

// Cuentas precargadas en la base de datos para probar cada rol con un clic.
const CLAVE_DEMO = "BigBang2026!";
const CUENTAS_DEMO = [
  { rol: "Administración", email: "admin@bigbang.test" },
  { rol: "Coordinación", email: "coord@bigbang.test" },
  { rol: "Tallerista", detalle: "Clara Vega", email: "tallerista@bigbang.test" },
  { rol: "Participante", detalle: "Sofía Méndez", email: "participante@bigbang.test" },
];

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string } => {
    const r = s["redirect"];
    return typeof r === "string" && r.startsWith("/") && !r.startsWith("//") ? { redirect: r } : {};
  },
  head: () => ({
    meta: [
      { title: "Ingresar · Big Bang Nature Stays" },
      { name: "description", content: "Ingresa o crea tu cuenta para inscribirte a talleres y retiros." },
      { property: "og:title", content: "Ingresar · Big Bang Nature Stays" },
      { property: "og:description", content: "Ingresa o crea tu cuenta para inscribirte a talleres y retiros." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Acceso,
});

function explicar(mensaje: string): string {
  if (/Invalid login credentials/i.test(mensaje)) return "Email o contraseña incorrectos.";
  if (/Database error querying schema/i.test(mensaje))
    return "La base de datos devolvió un error interno al iniciar sesión con esta cuenta (Database error querying schema). No es un problema de contraseña: la cuenta necesita corregirse en Supabase.";
  if (/already registered/i.test(mensaje)) return "Ya existe una cuenta con ese email.";
  if (/Password should be/i.test(mensaje)) return "La contraseña debe tener al menos 6 caracteres.";
  return mensaje;
}

function Acceso() {
  const { redirect } = Route.useSearch();
  const { user, listo } = useSesion();
  const navigate = useNavigate();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [nombre, setNombre] = useState("");

  async function continuar() {
    if (redirect) router.history.push(redirect);
    else await navigate({ to: "/panel" });
  }

  async function ingresar(correo: string, contrasena: string, marca: string) {
    setError(null);
    setAviso(null);
    setOcupado(marca);
    const { error: e } = await supabase.auth.signInWithPassword({ email: correo, password: contrasena });
    setOcupado(null);
    if (e) setError(explicar(e.message));
    else await continuar();
  }

  async function registrar() {
    setError(null);
    setAviso(null);
    setOcupado("registro");
    const { data, error: e } = await supabase.auth.signUp({
      email,
      password: clave,
      options: { emailRedirectTo: window.location.origin, data: { nombre, nombre_completo: nombre } },
    });
    setOcupado(null);
    if (e) setError(explicar(e.message));
    else if (data.session) await continuar();
    else setAviso("Te enviamos un correo para confirmar tu cuenta. Ábrelo y luego ingresa aquí.");
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-2 lg:py-16">
      <div className="rounded-3xl border border-border bg-card p-6 shadow-suave sm:p-8">
        <h1 className="text-3xl font-semibold text-primary">Tu cuenta</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {redirect
            ? "Ingresa o crea tu cuenta y seguimos con tu inscripción donde la dejaste."
            : "Ingresa para ver tus inscripciones o tu panel de trabajo."}
        </p>

        {listo && user ? (
          <div className="mt-5 rounded-2xl bg-muted p-4 text-sm">
            <p>
              Ya iniciaste sesión como <strong>{user.email}</strong>.
            </p>
            <Button className="mt-3" size="sm" onClick={() => void continuar()}>
              {redirect ? "Continuar con mi inscripción" : "Ir a mi panel"}
            </Button>
          </div>
        ) : null}

        <Tabs defaultValue="ingresar" className="mt-6">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="ingresar">Ingresar</TabsTrigger>
            <TabsTrigger value="registro">Crear cuenta</TabsTrigger>
          </TabsList>
          <TabsContent value="ingresar">
            <form
              className="mt-4 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void ingresar(email, clave, "form");
              }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="clave">Contraseña</Label>
                <Input id="clave" type="password" required autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} />
              </div>
              <Button type="submit" className="w-full" disabled={ocupado !== null}>
                {ocupado === "form" ? "Ingresando…" : "Ingresar"}
              </Button>
            </form>
          </TabsContent>
          <TabsContent value="registro">
            <form
              className="mt-4 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void registrar();
              }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="nombre">Nombre y apellido</Label>
                <Input id="nombre" required autoComplete="name" value={nombre} onChange={(e) => setNombre(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email-registro">Email</Label>
                <Input id="email-registro" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="clave-registro">Contraseña</Label>
                <Input id="clave-registro" type="password" required minLength={6} autoComplete="new-password" value={clave} onChange={(e) => setClave(e.target.value)} />
              </div>
              <Button type="submit" className="w-full" disabled={ocupado !== null}>
                {ocupado === "registro" ? "Creando cuenta…" : "Crear cuenta"}
              </Button>
            </form>
          </TabsContent>
        </Tabs>

        <div className="mt-4 space-y-2" aria-live="polite">
          {error ? (
            <p role="alert" className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {error}
            </p>
          ) : null}
          {aviso ? <p className="rounded-2xl bg-success/10 px-4 py-3 text-sm text-success">{aviso}</p> : null}
        </div>
      </div>

      <div className="rounded-3xl bg-primary p-6 text-primary-foreground sm:p-8">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] opacity-80">
          <KeyRound className="size-4" /> Acceso rápido demo
        </p>
        <h2 className="mt-3 text-2xl font-semibold">Prueba cada rol con un clic</h2>
        <p className="mt-2 text-sm opacity-85">
          Cuentas de prueba precargadas. Cada una abre el panel que le corresponde.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {CUENTAS_DEMO.map((c) => (
            <button
              key={c.email}
              type="button"
              disabled={ocupado !== null}
              onClick={() => void ingresar(c.email, CLAVE_DEMO, c.email)}
              className="cursor-pointer rounded-2xl bg-primary-foreground/10 p-4 text-left transition-colors hover:bg-primary-foreground/20 focus-visible:outline-2 focus-visible:outline-primary-foreground disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className="block font-display text-lg font-semibold">
                {ocupado === c.email ? "Ingresando…" : c.rol}
              </span>
              {c.detalle ? <span className="block text-sm opacity-85">{c.detalle}</span> : null}
              <span className="mt-1 block break-all text-xs opacity-70">{c.email}</span>
            </button>
          ))}
        </div>
        <p className="mt-6 text-sm opacity-80">
          ¿Solo quieres mirar?{" "}
          <Link to="/" className="font-semibold underline underline-offset-4">
            Volver a la agenda
          </Link>
        </p>
      </div>
    </div>
  );
}
