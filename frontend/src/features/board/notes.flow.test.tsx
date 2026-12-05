import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay } from "msw";
import { http, HttpResponse } from "msw/http";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Providers } from "@/app/providers";
import { NotesSection } from "@/features/board/components/NotesSection";
import type { CreateNoteRequest, Note, NotePage } from "@/features/board/types";
import {
  describeRequest,
  mockApi,
  problem,
  server,
  type SentRequest,
} from "@/test/msw";
import {
  buildNote,
  createTestQueryClient,
  pageOf,
  signIn,
  signOut,
} from "@/test/utils";

mockApi();

const LIST = "/api/applications/7/notes";
const note = buildNote({ id: 1, applicationId: 7, content: "Primera nota" });

/** Serves the notes and records every request; `notes` is read on each call. */
function serveNotes(sent: SentRequest[], notes: Note[]) {
  server.use(
    http.get<never, never, NotePage>(LIST, async ({ request }) => {
      sent.push(await describeRequest(request));
      return HttpResponse.json(pageOf(notes));
    }),
  );
}

function renderNotes() {
  render(
    <Providers queryClient={createTestQueryClient()}>
      <NotesSection applicationId={7} />
    </Providers>,
  );
  return userEvent.setup();
}

function summary(sent: SentRequest[]) {
  return sent.map(({ method, path, body }) => [method, path, body]);
}

async function confirmDelete(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    await screen.findByRole("button", { name: /^Eliminar nota de/ }),
  );
  await user.click(
    within(screen.getByRole("dialog")).getByRole("button", {
      name: "Eliminar",
    }),
  );
}

const LIST_REQUEST = ["GET", `${LIST}?page=0&size=20`, null];

describe("notes flow", () => {
  beforeEach(() => {
    signIn();
  });

  afterEach(() => {
    toast.dismiss();
    signOut();
  });

  it("shows that the notes are loading", async () => {
    const sent: SentRequest[] = [];
    server.use(
      http.get(LIST, async ({ request }) => {
        sent.push(await describeRequest(request));
        await delay("infinite");
      }),
    );
    renderNotes();

    expect(screen.getByText("Cargando notas…")).toHaveAttribute(
      "role",
      "status",
    );
    await waitFor(() => expect(summary(sent)).toEqual([LIST_REQUEST]));
  });

  it("shows an empty list", async () => {
    serveNotes([], []);
    renderNotes();

    expect(
      await screen.findByText("Todavía no hay notas."),
    ).toBeInTheDocument();
  });

  it("shows an error and loads the notes on retry", async () => {
    const sent: SentRequest[] = [];
    serveNotes(sent, [note]);
    server.use(
      http.get(LIST, () => problem(500, { detail: "Unexpected error" }), {
        once: true,
      }),
    );
    const user = renderNotes();

    expect(
      await screen.findByText("No se pudieron cargar las notas."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Unexpected error")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByText("Primera nota")).toBeInTheDocument();
    expect(summary(sent)).toEqual([LIST_REQUEST]);
  });

  it("adds a note, shows it and empties the field", async () => {
    const sent: SentRequest[] = [];
    const notes: Note[] = [];
    serveNotes(sent, notes);
    server.use(
      http.post<never, CreateNoteRequest, Note>(LIST, async ({ request }) => {
        sent.push(await describeRequest(request));
        const created = buildNote({
          id: 2,
          applicationId: 7,
          content: (await request.json()).content,
        });
        notes.push(created);
        return HttpResponse.json(created, { status: 201 });
      }),
    );
    const user = renderNotes();
    await screen.findByText("Todavía no hay notas.");

    await user.type(screen.getByLabelText("Nueva nota"), "  Llamar el lunes  ");
    await user.click(screen.getByRole("button", { name: "Agregar nota" }));

    expect(
      await within(
        await screen.findByRole("list", { name: "Notas de la postulación" }),
      ).findByText("Llamar el lunes"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Nueva nota")).toHaveValue("");
    expect(summary(sent)).toEqual([
      LIST_REQUEST,
      ["POST", LIST, { content: "Llamar el lunes" }],
      LIST_REQUEST,
    ]);
  });

  it("deletes a note only after confirming", async () => {
    const sent: SentRequest[] = [];
    const notes = [note];
    serveNotes(sent, notes);
    server.use(
      http.delete("/api/notes/1", async ({ request }) => {
        sent.push(await describeRequest(request));
        notes.length = 0;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const user = renderNotes();

    await user.click(
      await screen.findByRole("button", { name: /^Eliminar nota de/ }),
    );
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Cancelar",
      }),
    );
    expect(screen.getByText("Primera nota")).toBeInTheDocument();
    expect(summary(sent)).toEqual([LIST_REQUEST]);

    await confirmDelete(user);

    expect(await screen.findByText("Nota eliminada.")).toBeInTheDocument();
    expect(
      await screen.findByText("Todavía no hay notas."),
    ).toBeInTheDocument();
    expect(summary(sent)).toEqual([
      LIST_REQUEST,
      ["DELETE", "/api/notes/1", null],
      LIST_REQUEST,
    ]);
  });

  it("keeps the note and explains a 403 on delete", async () => {
    const sent: SentRequest[] = [];
    serveNotes(sent, [note]);
    server.use(
      http.delete("/api/notes/1", async ({ request }) => {
        sent.push(await describeRequest(request));
        return problem(403, { detail: "Access denied" });
      }),
    );
    const user = renderNotes();

    await confirmDelete(user);

    expect(
      await screen.findByText("No tienes permiso para eliminar esta nota."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Access denied")).toBeNull();
    expect(screen.getByText("Primera nota")).toBeInTheDocument();
    expect(summary(sent)).toEqual([
      LIST_REQUEST,
      ["DELETE", "/api/notes/1", null],
    ]);
  });

  it("keeps the text when saving fails", async () => {
    const sent: SentRequest[] = [];
    serveNotes(sent, []);
    server.use(
      http.post(LIST, async ({ request }) => {
        sent.push(await describeRequest(request));
        return problem(500, { detail: "Unexpected error" });
      }),
    );
    const user = renderNotes();
    await screen.findByText("Todavía no hay notas.");

    await user.type(screen.getByLabelText("Nueva nota"), "No se debe perder");
    await user.click(screen.getByRole("button", { name: "Agregar nota" }));

    expect(
      await screen.findByText(
        "No se pudo guardar la nota. Inténtalo de nuevo.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Unexpected error")).toBeNull();
    expect(screen.getByLabelText("Nueva nota")).toHaveValue(
      "No se debe perder",
    );
    expect(summary(sent)).toEqual([
      LIST_REQUEST,
      ["POST", LIST, { content: "No se debe perder" }],
    ]);
  });
});
