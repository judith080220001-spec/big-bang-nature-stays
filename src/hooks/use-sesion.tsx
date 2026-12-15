import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import type { User } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { resolverAcceso } from "@/lib/datos";
import { supabase } from "@/lib/supabase";

type Sesion = { user: User | null; listo: boolean };

const Contexto = createContext<Sesion>({ user: null, listo: false });

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [sesion, setSesion] = useState<Sesion>({ user: null, listo: false });

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      setSesion({ user: data.session?.user ?? null, listo: true });
    });
    // The only auth listener in the app: it keeps the header in step with the session.
    const { data } = supabase.auth.onAuthStateChange((evento, s) => {
      setSesion({ user: s?.user ?? null, listo: true });
      if (evento !== "SIGNED_IN" && evento !== "SIGNED_OUT" && evento !== "USER_UPDATED") return;
      void router.invalidate();
      if (evento !== "SIGNED_OUT") void queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  return <Contexto.Provider value={sesion}>{children}</Contexto.Provider>;
}

export function useSesion() {
  return useContext(Contexto);
}

/** Rol y perfil de quien inició sesión, para mostrar u ocultar controles. */
export function useAcceso() {
  const { user } = useSesion();
  const consulta = useQuery({
    queryKey: ["acceso", user?.id ?? "anonimo"],
    queryFn: () => (user ? resolverAcceso(user) : null),
    enabled: !!user,
    staleTime: 5 * 60_000,
  });
  return consulta.data ?? null;
}
