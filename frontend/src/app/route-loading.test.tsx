import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RouteError } from "@/app/RouteStates";
import { renderRoute, signIn, signOut } from "@/test/utils";

// Here the pages must load on demand, as in the browser.
vi.mock("@/test/preloadPages", () => ({}));

// Stands in for a slow network: the page module arrives when the test says so.
const metricsDownload = vi.hoisted(() => {
  let finish: () => void = () => {};
  const done = new Promise<void>((resolve) => {
    finish = resolve;
  });
  return { done, finish: () => finish() };
});

vi.mock("@/features/metrics/components/MetricsPage", async () => {
  await metricsDownload.done;
  return { MetricsPage: () => <h1>Métricas descargadas</h1> };
});

// Stands in for a chunk that cannot be downloaded.
vi.mock("@/features/jobs/components/JobsPage", () => {
  throw new Error("Failed to fetch dynamically imported module");
});
vi.mock("@/features/auth/components/LoginPage", () => {
  throw new Error("Failed to fetch dynamically imported module");
});

/** React and the router report a caught error; that is expected here. */
function silenceExpectedErrors() {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
}

describe("route code splitting", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    signOut();
  });

  it("shows an accessible loading state while a page downloads", async () => {
    signIn();
    renderRoute("/");

    expect(await screen.findByText("Cargando página…")).toHaveAttribute(
      "role",
      "status",
    );
    expect(screen.getByRole("link", { name: "Vacantes" })).toBeInTheDocument();

    metricsDownload.finish();

    expect(
      await screen.findByRole("heading", { name: "Métricas descargadas" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Cargando página…")).toBeNull();
  });

  it("explains a failed download inside the layout and offers to reload", async () => {
    silenceExpectedErrors();
    const reload = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload });
    signIn();
    renderRoute("/jobs");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("No se pudo mostrar esta pantalla");
    expect(alert).toHaveTextContent("Revisa tu conexión y recarga la página.");
    expect(alert).not.toHaveTextContent("Failed to fetch");
    expect(
      screen.getByRole("link", { name: "Candidatos" }),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Recargar" }));

    expect(reload).toHaveBeenCalledOnce();
  });

  it("shows the same message outside the layout", async () => {
    silenceExpectedErrors();
    renderRoute("/login");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudo mostrar esta pantalla",
    );
    expect(
      screen.getByRole("button", { name: "Recargar" }),
    ).toBeInTheDocument();
  });

  it("does not blame the connection when a screen fails to render", async () => {
    silenceExpectedErrors();
    const reload = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload });
    const failure = new Error("Maximum update depth exceeded");
    function Broken(): never {
      throw failure;
    }
    const router = createMemoryRouter([
      { path: "/", element: <Broken />, errorElement: <RouteError /> },
    ]);
    render(<RouterProvider router={router} />);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      "Ocurrió un error inesperado. Recarga la página para continuar.",
    );
    expect(alert).not.toHaveTextContent("conexión");
    expect(alert).not.toHaveTextContent(failure.message);
    // The original error still reaches the console.
    expect(vi.mocked(console.error).mock.calls.flat()).toContain(failure);

    await userEvent.click(screen.getByRole("button", { name: "Recargar" }));

    expect(reload).toHaveBeenCalledOnce();
  });

  it("names the notification region in Spanish", async () => {
    signIn();
    renderRoute("/nada");

    await waitFor(() =>
      expect(
        screen.getByRole("region", { name: /^Notificaciones/ }),
      ).toBeInTheDocument(),
    );
  });
});
