import { createFileRoute, Link, redirect } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { rutaPorRol } from "@/lib/dominio";

export const Route = createFileRoute("/_authenticated/panel")({
  beforeLoad: ({ context }) => {
    const ruta = rutaPorRol(context.rol);
    if (ruta) throw redirect({ to: ruta });
  },
  head: () => ({ meta: [{ title: "Mi panel · Big Bang Nature Stays" }, { name: "robots", content: "noindex" }] }),
  component: SinRol,
});

function SinRol() {
  const { user, errorPerfil } = Route.useRouteContext();
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-3xl font-semibold text-primary">Tu cuenta aún no tiene un rol</h1>
      <p className="mt-3 text-muted-foreground">
        Ingresaste como {user.email}, pero no pudimos leer tu rol en la base de datos.
      </p>
      <p className="mt-3 rounded-2xl bg-muted px-4 py-3 text-sm">
        {errorPerfil
          ? `La base de datos respondió: ${errorPerfil}`
          : "No existe un perfil con rol asignado para esta cuenta. Pide a administración que lo cree."}
      </p>
      <Button asChild className="mt-6">
        <Link to="/">Volver a la agenda</Link>
      </Button>
    </div>
  );
}
