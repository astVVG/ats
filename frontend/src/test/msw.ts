import { cleanup } from "@testing-library/react";
import { HttpResponse } from "msw/http";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, expect } from "vitest";
import type { ProblemDetail } from "@/shared/api/errors";

/** The API as the tests that call mockApi() see it; each test adds handlers. */
export const server = setupServer();

/**
 * Starts the server for the calling test file only, so the files that mock the
 * API modules are not affected. A request without a handler fails the test.
 */
export function mockApi() {
  const unhandled: string[] = [];

  beforeAll(() => {
    server.listen({ onUnhandledFrame: "error" });
    // The app turns the failed request into an error screen, which a test could
    // take for the expected one; recording it makes the test fail anyway.
    server.events.on("request:unhandled", ({ request }) => {
      unhandled.push(`${request.method} ${new URL(request.url).pathname}`);
    });
  });

  afterEach(() => {
    // Unmounted first, so nothing asks again once the handlers are gone.
    cleanup();
    server.resetHandlers();
    expect(unhandled.splice(0)).toEqual([]);
  });

  afterAll(() => {
    server.events.removeAllListeners();
    server.close();
  });
}

export type SentRequest = {
  method: string;
  /** Path with its query string. */
  path: string;
  body: unknown;
  authorization: string | null;
};

/** What a handler received, in a shape a test can compare. */
export async function describeRequest(request: Request): Promise<SentRequest> {
  const url = new URL(request.url);
  const text = await request.clone().text();
  return {
    method: request.method,
    path: url.pathname + url.search,
    body: text === "" ? null : (JSON.parse(text) as unknown),
    authorization: request.headers.get("Authorization"),
  };
}

/** An error response with the ProblemDetail body the backend sends. */
export function problem(status: number, body: ProblemDetail = {}) {
  return HttpResponse.json({ status, ...body }, { status });
}
