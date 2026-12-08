import { describe, expect, it, vi } from "vitest";
import { applyFieldErrors } from "@/shared/lib/field-errors";

type Values = { name: string; email: string };

const FIELDS: readonly (keyof Values)[] = ["name", "email"];

function apply(errors: Parameters<typeof applyFieldErrors>[0]) {
  const setError = vi.fn();
  const unmatched = applyFieldErrors<Values>(errors, FIELDS, setError);
  return { unmatched, calls: setError.mock.calls };
}

describe("applyFieldErrors", () => {
  it("does nothing with an empty list", () => {
    expect(apply([])).toEqual({ unmatched: false, calls: [] });
  });

  it("does nothing when the response has no errors", () => {
    expect(apply(undefined)).toEqual({ unmatched: false, calls: [] });
  });

  it("sets the error on its field without asking for focus", () => {
    expect(apply([{ field: "email", message: "inválido" }])).toEqual({
      unmatched: false,
      calls: [["email", { message: "inválido" }]],
    });
  });

  it("sets several fields in the order received", () => {
    const { unmatched, calls } = apply([
      { field: "email", message: "inválido" },
      { field: "name", message: "vacío" },
    ]);

    expect(unmatched).toBe(false);
    expect(calls).toEqual([
      ["email", { message: "inválido" }],
      ["name", { message: "vacío" }],
    ]);
  });

  it("sets every error of a field in order, so the last one stays", () => {
    const { calls } = apply([
      { field: "name", message: "primero" },
      { field: "name", message: "segundo" },
    ]);

    expect(calls).toEqual([
      ["name", { message: "primero" }],
      ["name", { message: "segundo" }],
    ]);
  });

  it("reports unknown fields and still sets the known ones", () => {
    const { unmatched, calls } = apply([
      { field: "otro", message: "ajeno" },
      { field: "name", message: "vacío" },
    ]);

    expect(unmatched).toBe(true);
    expect(calls).toEqual([["name", { message: "vacío" }]]);
  });
});
