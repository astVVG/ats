import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { afterEach, describe, expect, it } from "vitest";
import { useSessionStore } from "@/features/auth/store";
import type { LoginRequest, LoginResponse, User } from "@/features/auth/types";
import type { Job } from "@/features/jobs/types";
import type { components } from "@/shared/api/schema";
import {
  describeRequest,
  mockApi,
  problem,
  server,
  type SentRequest,
} from "@/test/msw";
import {
  buildJob,
  loginResponse,
  pageOf,
  recruiterUser,
  renderRoute,
  signIn,
  signOut,
} from "@/test/utils";

mockApi();

const credentials: LoginRequest = {
  email: "rita@example.com",
  password: "clave-de-prueba",
};

type JobPage = components["schemas"]["PageResponseJobResponse"];

/** Handlers of a login that works; every request they get goes into `sent`. */
function acceptLogin(sent: SentRequest[]) {
  server.use(
    http.post<never, LoginRequest, LoginResponse>(
      "/api/auth/login",
      async ({ request }) => {
        sent.push(await describeRequest(request));
        return HttpResponse.json(loginResponse("token-nuevo"));
      },
    ),
    http.get<never, never, User>("/api/me", async ({ request }) => {
      sent.push(await describeRequest(request));
      return HttpResponse.json(recruiterUser);
    }),
    // The main screen asks for these; their data does not matter here.
    http.get("/api/metrics/*", () => problem(500, { detail: "Not needed" })),
  );
}

function listJobs(sent: SentRequest[], jobs: Job[]) {
  return http.get<never, never, JobPage>("/api/jobs", async ({ request }) => {
    sent.push(await describeRequest(request));
    return HttpResponse.json(pageOf(jobs));
  });
}

async function logIn(user = userEvent.setup()) {
  await user.type(await screen.findByLabelText("Correo"), credentials.email);
  await user.type(screen.getByLabelText("Contraseña"), credentials.password);
  await user.click(screen.getByRole("button", { name: "Iniciar sesión" }));
  return user;
}

describe("login flow", () => {
  afterEach(() => {
    signOut();
  });

  it("logs in, opens Metrics and sends the token from then on", async () => {
    const sent: SentRequest[] = [];
    acceptLogin(sent);
    server.use(listJobs(sent, [buildJob()]));
    const router = renderRoute("/login");

    const user = await logIn();

    expect(
      await screen.findByRole("heading", { name: "Métricas" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/metrics");
    expect(sent).toEqual([
      {
        method: "POST",
        path: "/api/auth/login",
        body: credentials,
        authorization: null,
      },
      {
        method: "GET",
        path: "/api/me",
        body: null,
        authorization: "Bearer token-nuevo",
      },
    ]);

    await user.click(screen.getByRole("link", { name: "Vacantes" }));

    expect(
      await screen.findByText("Desarrollador backend"),
    ).toBeInTheDocument();
    // Metrics also asks for jobs, so the last request is the one of this screen.
    expect(sent.at(-1)).toMatchObject({
      method: "GET",
      path: expect.stringMatching(/^\/api\/jobs\?/) as string,
      authorization: "Bearer token-nuevo",
    });
  });

  it("explains wrong credentials and stays on the form", async () => {
    const sent: SentRequest[] = [];
    server.use(
      http.post("/api/auth/login", async ({ request }) => {
        sent.push(await describeRequest(request));
        return problem(401, { detail: "Bad credentials" });
      }),
    );
    const router = renderRoute("/login");

    await logIn();

    expect(
      await screen.findByText("Correo o contraseña incorrectos"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Bad credentials")).toBeNull();
    expect(router.state.location.pathname).toBe("/login");
    expect(screen.getByLabelText("Correo")).toHaveValue(credentials.email);
    expect(useSessionStore.getState().token).toBeNull();
    expect(sent).toHaveLength(1);
    expect(sent[0].body).toEqual(credentials);
  });

  it("explains a network error", async () => {
    server.use(http.post("/api/auth/login", () => HttpResponse.error()));
    renderRoute("/login");

    await logIn();

    expect(
      await screen.findByText(
        "No se pudo iniciar sesión. Revisa tu conexión e inténtalo de nuevo.",
      ),
    ).toBeInTheDocument();
    expect(useSessionStore.getState().token).toBeNull();
    expect(
      screen.getByRole("button", { name: "Iniciar sesión" }),
    ).toBeEnabled();
  });

  it("returns to the protected route asked for before the login", async () => {
    const sent: SentRequest[] = [];
    acceptLogin(sent);
    server.use(listJobs(sent, [buildJob()]));
    const router = renderRoute("/jobs");

    await logIn();

    expect(
      await screen.findByText("Desarrollador backend"),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/jobs");
  });

  it("ends an expired session and returns to the same screen after login", async () => {
    const sent: SentRequest[] = [];
    signIn();
    server.use(
      http.get("/api/jobs", async ({ request }) => {
        sent.push(await describeRequest(request));
        return problem(401, { detail: "Token expired" });
      }),
    );
    const router = renderRoute("/jobs");

    expect(
      await screen.findByRole("heading", { name: "Iniciar sesión" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/login");
    expect(useSessionStore.getState().token).toBeNull();
    expect(sent[0].authorization).toBe("Bearer token-123");

    sent.length = 0;
    acceptLogin(sent);
    server.use(listJobs(sent, [buildJob()]));
    await logIn();

    expect(
      await screen.findByText("Desarrollador backend"),
    ).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe("/jobs"));
    expect(sent.at(-1)?.authorization).toBe("Bearer token-nuevo");
  });
});
