import { useRouteError } from "react-router";
import { isDownloadError } from "@/app/routeDownload";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";

type RouteStateProps = {
  /** For routes outside the layout, which have no header or page container. */
  fullScreen?: boolean;
};

const FULL_SCREEN =
  "flex min-h-screen flex-col items-center justify-center p-4";

export function PageLoading({ fullScreen = false }: RouteStateProps) {
  return (
    <div className={cn(fullScreen && FULL_SCREEN)}>
      <p role="status" className="text-muted-foreground">
        Cargando página…
      </p>
    </div>
  );
}

/**
 * Shown when a screen fails to download or to render. It reloads the whole page
 * because a failed lazy() import is remembered and would fail again.
 */
export function RouteError({ fullScreen = false }: RouteStateProps) {
  const error = useRouteError();
  return (
    <div role="alert" className={cn("space-y-4", fullScreen && FULL_SCREEN)}>
      <h1 className="text-2xl font-bold">No se pudo mostrar esta pantalla</h1>
      <p className="text-muted-foreground">
        {isDownloadError(error)
          ? "Revisa tu conexión y recarga la página."
          : "Ocurrió un error inesperado. Recarga la página para continuar."}
      </p>
      <Button type="button" onClick={() => window.location.reload()}>
        Recargar
      </Button>
    </div>
  );
}
