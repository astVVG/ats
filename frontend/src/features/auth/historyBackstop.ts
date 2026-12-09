const BACKSTOP_KEY = "__atsAuthenticatedBackstop";
const BACKSTOP_ID = `${Date.now()}-${Math.random()}`;

export function installAuthenticatedHistoryBackstop(
  getCurrentHref: () => string,
  getCurrentHistoryIndex: () => number | null,
) {
  const currentState: unknown = window.history.state;

  if (
    typeof currentState !== "object" ||
    currentState === null ||
    !("idx" in currentState)
  ) {
    return () => {};
  }
  const currentIndex = Reflect.get(currentState, "idx");
  if (typeof currentIndex !== "number") {
    return () => {};
  }

  const alreadyInstalled =
    Reflect.get(currentState, BACKSTOP_KEY) === BACKSTOP_ID;
  const state = alreadyInstalled
    ? currentState
    : { ...currentState, [BACKSTOP_KEY]: BACKSTOP_ID };

  window.history.replaceState(state, "", window.location.href);
  if (!alreadyInstalled) {
    window.history.pushState(state, "", window.location.href);
  }

  function keepAtAuthenticatedBoundary(event: PopStateEvent) {
    const poppedState: unknown = event.state;
    if (
      typeof poppedState === "object" &&
      poppedState !== null &&
      Reflect.get(poppedState, BACKSTOP_KEY) === BACKSTOP_ID &&
      Reflect.get(poppedState, "idx") === getCurrentHistoryIndex()
    ) {
      window.history.pushState(poppedState, "", getCurrentHref());
    }
  }

  window.addEventListener("popstate", keepAtAuthenticatedBoundary);
  return () =>
    window.removeEventListener("popstate", keepAtAuthenticatedBoundary);
}
