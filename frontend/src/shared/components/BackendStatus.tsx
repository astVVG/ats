import { useHealth } from "@/shared/hooks/useHealth";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";

export function BackendStatus() {
  const { data, isPending, isError, isFetching, refetch } = useHealth();
  const unavailable = !isPending && (isError || data.status !== "UP");

  const state = isPending
    ? {
        label: "Verificando backend…",
        dot: "bg-muted-foreground animate-pulse",
      }
    : unavailable
      ? { label: "Backend no disponible", dot: "bg-destructive" }
      : { label: "Backend disponible", dot: "bg-success" };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <p
        role="status"
        className="inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm text-muted-foreground"
      >
        <span
          aria-hidden="true"
          className={cn("size-2 rounded-full", state.dot)}
        />
        {state.label}
      </p>
      {unavailable && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isFetching}
          onClick={() => void refetch()}
        >
          Reintentar
        </Button>
      )}
    </div>
  );
}
