import type {
  DndContextProps,
  DragEndEvent,
  DragStartEvent,
} from "@dnd-kit/core";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay } from "msw";
import { http, HttpResponse } from "msw/http";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  Application,
  Board,
  CreateApplicationRequest,
  MoveApplicationRequest,
} from "@/features/board/types";
import type { components } from "@/shared/api/schema";
import { STAGE_LABELS, type Stage } from "@/shared/lib/stages";
import {
  describeRequest,
  mockApi,
  problem,
  server,
  type SentRequest,
} from "@/test/msw";
import {
  buildBoard,
  buildBoardCard,
  buildCandidate,
  pageOf,
  renderRoute,
  signIn,
  signOut,
} from "@/test/utils";

// jsdom has no layout, so pointer drags cannot be simulated. The real DndContext
// still renders; the test keeps its latest props to fire the drag callbacks.
// Sensors, collisions and the keyboard interaction are therefore not covered.
const dnd = vi.hoisted(() => ({ props: null as DndContextProps | null }));
vi.mock("@dnd-kit/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@dnd-kit/core")>();
  function RecordingDndContext(props: DndContextProps) {
    dnd.props = props;
    return <actual.DndContext {...props} />;
  }
  return { ...actual, DndContext: RecordingDndContext };
});

mockApi();

type CandidatePage = components["schemas"]["PageResponseCandidateResponse"];

const card = (id: number, fullName: string) =>
  buildBoardCard({
    id,
    candidate: { id: id + 100, fullName, email: `c${id}@example.com` },
  });

const ana = card(1, "Ana");
const beto = card(2, "Beto");

function sampleBoard(job: Partial<Board["job"]> = {}): Board {
  return buildBoard({ job, cards: { APPLIED: [ana], INTERVIEW: [beto] } });
}

const application: Application = {
  id: 1,
  jobId: 10,
  candidateId: 101,
  stage: "INTERVIEW",
  position: 0,
  rating: null,
  createdAt: "2026-04-10T10:00:00Z",
  updatedAt: "2026-04-11T10:00:00Z",
};

/** Answers the board request with each board in turn, then repeats the last. */
function serveBoard(sent: SentRequest[], ...boards: Board[]) {
  let calls = 0;
  server.use(
    http.get<never, never, Board>("/api/jobs/10/board", async ({ request }) => {
      sent.push(await describeRequest(request));
      return HttpResponse.json(boards[Math.min(calls++, boards.length - 1)]);
    }),
  );
}

function column(stage: Stage) {
  return screen.getByRole("region", { name: STAGE_LABELS[stage] });
}

function names(stage: Stage) {
  return within(column(stage))
    .queryAllByRole("link")
    .map((link) => link.textContent);
}

/** Picks up the application and drops it on a column or on another card. */
function drop(active: number, over: number | Stage) {
  const start = { active: { id: active } };
  const end = { active: { id: active }, over: { id: over } };
  act(() => dnd.props?.onDragStart?.(start as unknown as DragStartEvent));
  act(() => dnd.props?.onDragEnd?.(end as unknown as DragEndEvent));
}

function title() {
  return screen.findByRole("heading", { name: "Desarrollador backend" });
}

describe("board flow", () => {
  beforeEach(() => {
    signIn();
  });

  afterEach(() => {
    dnd.props = null;
    toast.dismiss();
    signOut();
  });

  it("shows that the board is loading", async () => {
    const sent: SentRequest[] = [];
    server.use(
      http.get("/api/jobs/10/board", async ({ request }) => {
        sent.push(await describeRequest(request));
        await delay("infinite");
      }),
    );
    renderRoute("/jobs/10/board");

    expect(await screen.findByText("Cargando tablero…")).toHaveAttribute(
      "role",
      "status",
    );
    await waitFor(() =>
      expect(sent).toEqual([
        {
          method: "GET",
          path: "/api/jobs/10/board",
          body: null,
          authorization: "Bearer token-123",
        },
      ]),
    );
  });

  it("shows an error and loads the board on retry", async () => {
    const sent: SentRequest[] = [];
    serveBoard(sent, sampleBoard());
    server.use(
      http.get(
        "/api/jobs/10/board",
        () => problem(500, { detail: "Unexpected error" }),
        { once: true },
      ),
    );
    renderRoute("/jobs/10/board");

    expect(
      await screen.findByText("No se pudo cargar el tablero."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Unexpected error")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await title()).toBeInTheDocument();
    expect(names("APPLIED")).toEqual(["Ana"]);
    expect(sent).toHaveLength(1);
  });

  it("shows an empty board", async () => {
    serveBoard([], buildBoard());
    renderRoute("/jobs/10/board");

    await title();
    expect(screen.getByText("0 postulaciones")).toBeInTheDocument();
    expect(screen.getAllByText("Sin postulaciones")).toHaveLength(5);
  });

  it("adds a candidate and reloads the board", async () => {
    const sent: SentRequest[] = [];
    const laura = buildCandidate({ id: 20 });
    serveBoard(
      sent,
      sampleBoard(),
      buildBoard({
        cards: {
          APPLIED: [ana, card(3, laura.fullName)],
          INTERVIEW: [beto],
        },
      }),
    );
    server.use(
      http.get<never, never, CandidatePage>("/api/candidates", () =>
        HttpResponse.json(pageOf([laura])),
      ),
      http.post<never, CreateApplicationRequest, Application>(
        "/api/applications",
        async ({ request }) => {
          sent.push(await describeRequest(request));
          return HttpResponse.json(
            { ...application, id: 3, candidateId: 20, stage: "APPLIED" },
            { status: 201 },
          );
        },
      ),
    );
    const user = userEvent.setup();
    renderRoute("/jobs/10/board");
    await title();

    await user.click(screen.getByRole("button", { name: "Agregar candidato" }));
    await user.click(
      await screen.findByRole("button", {
        name: `Agregar a ${laura.fullName}`,
      }),
    );

    expect(
      await screen.findByText("Candidato agregado a Postulado."),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(names("APPLIED")).toEqual(["Ana", laura.fullName]),
    );
    expect(sent.map(({ method, path, body }) => [method, path, body])).toEqual([
      ["GET", "/api/jobs/10/board", null],
      ["POST", "/api/applications", { jobId: 10, candidateId: 20 }],
      ["GET", "/api/jobs/10/board", null],
    ]);
  });

  it("moves a card and saves it", async () => {
    const sent: SentRequest[] = [];
    serveBoard(
      sent,
      sampleBoard(),
      buildBoard({ cards: { INTERVIEW: [beto, ana] } }),
    );
    server.use(
      http.patch<{ id: string }, MoveApplicationRequest, Application>(
        "/api/applications/:id/move",
        async ({ request }) => {
          sent.push(await describeRequest(request));
          return HttpResponse.json({ ...application, position: 1 });
        },
      ),
    );
    renderRoute("/jobs/10/board");
    await title();

    drop(1, "INTERVIEW");

    expect(names("INTERVIEW")).toEqual(["Beto", "Ana"]);
    await waitFor(() => expect(sent).toHaveLength(3));
    expect(sent[1]).toMatchObject({
      method: "PATCH",
      path: "/api/applications/1/move",
      body: { stage: "INTERVIEW", position: 1 },
    });
    expect(names("INTERVIEW")).toEqual(["Beto", "Ana"]);
    expect(names("APPLIED")).toEqual([]);
  });

  it.each([
    [409, "La vacante está cerrada y no admite cambios."],
    [403, "Solo un administrador puede sacar una postulación de Contratado."],
  ])(
    "puts the card back and shows a toast on a %s",
    async (status, message) => {
      const sent: SentRequest[] = [];
      let answer: () => void = () => {};
      const answered = new Promise<void>((resolve) => {
        answer = resolve;
      });
      let boardCalls = 0;
      server.use(
        http.get("/api/jobs/10/board", async () => {
          // The reload never answers, so what is shown is the rollback itself.
          if (boardCalls++ > 0) {
            await delay("infinite");
          }
          return HttpResponse.json(sampleBoard());
        }),
        http.patch("/api/applications/1/move", async ({ request }) => {
          sent.push(await describeRequest(request));
          await answered;
          return problem(status, { detail: "Move rejected" });
        }),
      );
      renderRoute("/jobs/10/board");
      await title();

      drop(1, "INTERVIEW");
      expect(names("INTERVIEW")).toEqual(["Beto", "Ana"]);
      answer();

      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(screen.queryByText("Move rejected")).toBeNull();
      expect(names("APPLIED")).toEqual(["Ana"]);
      expect(names("INTERVIEW")).toEqual(["Beto"]);
      expect(sent).toHaveLength(1);
      expect(sent[0]).toMatchObject({
        method: "PATCH",
        path: "/api/applications/1/move",
        body: { stage: "INTERVIEW", position: 1 },
      });
      await waitFor(() => expect(boardCalls).toBe(2));
    },
  );

  it("is read only for a closed job", async () => {
    serveBoard([], sampleBoard({ status: "CLOSED" }));
    renderRoute("/jobs/10/board");
    await title();

    expect(
      screen.getByText(/Vacante cerrada: no se pueden mover ni agregar/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Agregar candidato" }),
    ).toBeDisabled();
    const grips = screen.getAllByRole("button", {
      name: /^Mover postulación/,
    });
    expect(grips).toHaveLength(2);
    for (const grip of grips) {
      expect(grip).toBeDisabled();
    }
  });
});
