import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import type { ProblemDetail } from "@/shared/api/errors";

/** General error for forms that report errors they cannot place on a field. */
export const UNMATCHED_FIELDS_MESSAGE = "Revisa los datos del formulario.";

/**
 * Puts each server error on its form field; a repeated field keeps the last
 * message. Returns true when some error names a field not in `fields`.
 */
export function applyFieldErrors<TValues extends FieldValues>(
  errors: ProblemDetail["errors"],
  fields: readonly Path<TValues>[],
  setError: UseFormSetError<TValues>,
): boolean {
  let unmatched = false;
  for (const { field, message } of errors ?? []) {
    const name = fields.find((candidate) => candidate === field);
    if (name === undefined) {
      unmatched = true;
    } else {
      setError(name, { message });
    }
  }
  return unmatched;
}
