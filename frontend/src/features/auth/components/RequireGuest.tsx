import { Navigate, Outlet, useLocation } from "react-router";
import { useSessionStore } from "@/features/auth/store";

/** Path saved by RequireAuth before redirecting to the login. */
function redirectTarget(state: unknown): string {
  if (typeof state === "object" && state !== null && "from" in state) {
    const { from } = state;
    if (typeof from === "string" && from.startsWith("/") && from !== "/login") {
      return from;
    }
  }
  return "/";
}

/**
 * Routes for visitors without a session. The token alone decides: after a reload
 * the user is not loaded yet, and RequireAuth takes care of loading it.
 */
export function RequireGuest() {
  const token = useSessionStore((state) => state.token);
  const location = useLocation();

  if (token !== null) {
    return <Navigate to={redirectTarget(location.state)} replace />;
  }

  return <Outlet />;
}
