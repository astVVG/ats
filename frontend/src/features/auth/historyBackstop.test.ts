import { afterEach, describe, expect, it, vi } from "vitest";
import { installAuthenticatedHistoryBackstop } from "@/features/auth/historyBackstop";

describe("authenticated history backstop", () => {
  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("adds a boundary and restores the current app route after going back to it", () => {
    window.history.replaceState({ idx: 0 }, "", "/metrics");
    const pushState = vi.spyOn(window.history, "pushState");
    const removeBackstop = installAuthenticatedHistoryBackstop(
      () => "/metrics",
      () => 0,
    );
    const markedState = window.history.state;
    pushState.mockClear();

    window.dispatchEvent(new PopStateEvent("popstate", { state: markedState }));

    expect(pushState).toHaveBeenCalledWith(markedState, "", "/metrics");

    removeBackstop();
    pushState.mockRestore();
  });

  it("allows back navigation from an internal route to the boundary", () => {
    window.history.replaceState({ idx: 0 }, "", "/metrics");
    let currentIndex = 0;
    const removeBackstop = installAuthenticatedHistoryBackstop(
      () => "/metrics",
      () => currentIndex,
    );
    const markedState = window.history.state;
    const pushState = vi.spyOn(window.history, "pushState");
    pushState.mockClear();

    window.history.pushState({ idx: 1 }, "", "/jobs");
    currentIndex = 1;
    pushState.mockClear();
    window.dispatchEvent(new PopStateEvent("popstate", { state: markedState }));

    expect(pushState).not.toHaveBeenCalled();

    removeBackstop();
    pushState.mockRestore();
  });
});
