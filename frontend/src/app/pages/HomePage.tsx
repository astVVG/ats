import { BackendStatus } from "@/shared/components/BackendStatus";

export function HomePage() {
  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-bold">Mini ATS</h1>
      <p className="text-muted-foreground">Gestión de vacantes y candidatos</p>
      <div>
        <BackendStatus />
      </div>
    </section>
  );
}
