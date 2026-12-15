import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { LogOut } from "lucide-react";

import { Marca } from "@/components/bb/Marca";
import { Button } from "@/components/ui/button";
import { useAcceso, useSesion } from "@/hooks/use-sesion";
import { NOMBRE_ROL } from "@/lib/dominio";
import { supabase } from "@/lib/supabase";

export function Encabezado() {
  const { user, listo } = useSesion();
  const acceso = useAcceso();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function salir() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md print:hidden">
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="min-w-0" aria-label="Big Bang Nature Stays, inicio">
          <Marca />
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2" aria-label="Principal">
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
            <Link to="/">Agenda</Link>
          </Button>
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
            <Link to="/" hash="verificar">
              Verificar constancia
            </Link>
          </Button>
          {!listo ? (
            <span className="h-8 w-24" aria-hidden="true" />
          ) : user ? (
            <>
              <Button asChild size="sm">
                <Link to="/panel">
                  Mi panel
                  {acceso?.rol ? (
                    <span className="hidden font-normal opacity-80 md:inline">
                      · {NOMBRE_ROL[acceso.rol]}
                    </span>
                  ) : null}
                </Link>
              </Button>
              <Button variant="outline" size="sm" onClick={() => void salir()}>
                <LogOut />
                <span className="hidden sm:inline">Salir</span>
                <span className="sr-only sm:hidden">Salir</span>
              </Button>
            </>
          ) : (
            <Button asChild size="sm">
              <Link to="/auth">Ingresar</Link>
            </Button>
          )}
        </nav>
      </div>
    </header>
  );
}
