import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { accesoQuery } from "@/lib/datos";
import { supabase } from "@/lib/supabase";

// Client-only gate: the session lives in the browser, so the server cannot check it.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context, location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth", search: { redirect: location.href } });
    const acceso = await context.queryClient.ensureQueryData(accesoQuery(data.user));
    return { user: data.user, rol: acceso.rol, perfil: acceso.perfil, errorPerfil: acceso.error };
  },
  component: () => <Outlet />,
});
