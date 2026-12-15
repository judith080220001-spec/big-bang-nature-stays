import { QueryErrorResetBoundary } from "@tanstack/react-query";
import { Component, Suspense, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

type Props = { children: ReactNode; alReintentar: () => void };

class Barrera extends Component<Props, { error: Error | null }> {
  override state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  override render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="rounded-2xl border border-destructive/25 bg-destructive/5 p-5 text-sm">
        <p className="font-semibold text-destructive">No pudimos leer estos datos</p>
        <p className="mt-1 break-words text-muted-foreground">{error.message}</p>
        <Button
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={() => {
            this.props.alReintentar();
            this.setState({ error: null });
          }}
        >
          Reintentar
        </Button>
      </div>
    );
  }
}

/** Aísla la carga y los errores de un bloque para que no tumben la página entera. */
export function Limite({ children }: { children: ReactNode }) {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <Barrera alReintentar={reset}>
          <Suspense
            fallback={
              <div className="space-y-3" aria-busy="true">
                <Skeleton className="h-8 w-1/3" />
                <Skeleton className="h-28 w-full" />
              </div>
            }
          >
            {children}
          </Suspense>
        </Barrera>
      )}
    </QueryErrorResetBoundary>
  );
}
