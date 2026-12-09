import { Suspense, type ReactNode } from "react";
import { createBrowserRouter, Navigate, type RouteObject } from "react-router";
import { AppLayout } from "@/app/AppLayout";
import {
  BoardPage,
  CandidateDetailPage,
  CandidatesPage,
  CreateCandidatePage,
  CreateJobPage,
  EditCandidatePage,
  EditJobPage,
  JobsPage,
  LoginPage,
  MetricsPage,
  ThemePreviewPage,
  UsersPage,
} from "@/app/lazyPages";
import { NotFoundPage } from "@/app/pages/NotFoundPage";
import { PageLoading, RouteError } from "@/app/RouteStates";
import { RequireAuth } from "@/features/auth/components/RequireAuth";
import { RequireGuest } from "@/features/auth/components/RequireGuest";
import { RequireRole } from "@/features/auth/components/RequireRole";

/**
 * A boundary of its own per screen: React Router changes routes in a transition,
 * and only a new boundary shows its fallback then.
 */
function screen(name: string, element: ReactNode, fullScreen = false) {
  return (
    <Suspense key={name} fallback={<PageLoading fullScreen={fullScreen} />}>
      {element}
    </Suspense>
  );
}

// Only in development; the production build drops the page and its import.
const devRoutes: RouteObject[] = import.meta.env.DEV
  ? [{ path: "dev/theme", element: screen("theme", <ThemePreviewPage />) }]
  : [];

const pageRoutes: RouteObject[] = [
  // Metrics is the main screen; replace keeps "/" out of the history.
  { index: true, element: <Navigate to="/metrics" replace /> },
  { path: "jobs", element: screen("jobs", <JobsPage />) },
  { path: "jobs/new", element: screen("job-new", <CreateJobPage />) },
  { path: "jobs/:id/edit", element: screen("job-edit", <EditJobPage />) },
  { path: "jobs/:id/board", element: screen("board", <BoardPage />) },
  { path: "candidates", element: screen("candidates", <CandidatesPage />) },
  {
    path: "candidates/new",
    element: screen("candidate-new", <CreateCandidatePage />),
  },
  {
    path: "candidates/:id",
    element: screen("candidate", <CandidateDetailPage />),
  },
  {
    path: "candidates/:id/edit",
    element: screen("candidate-edit", <EditCandidatePage />),
  },
  { path: "metrics", element: screen("metrics", <MetricsPage />) },
  {
    element: <RequireRole role="ADMIN" />,
    children: [{ path: "users", element: screen("users", <UsersPage />) }],
  },
  ...devRoutes,
  { path: "*", element: <NotFoundPage /> },
];

export const routes: RouteObject[] = [
  {
    errorElement: <RouteError fullScreen />,
    children: [
      {
        element: <RequireGuest />,
        children: [
          { path: "/login", element: screen("login", <LoginPage />, true) },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            path: "/",
            element: <AppLayout />,
            // Errors stay inside the layout, so the navigation keeps working.
            children: [{ errorElement: <RouteError />, children: pageRoutes }],
          },
        ],
      },
    ],
  },
];

export function createAppRouter() {
  return createBrowserRouter(routes, { basename: import.meta.env.BASE_URL });
}
