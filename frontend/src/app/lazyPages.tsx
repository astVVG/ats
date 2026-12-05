import { lazy } from "react";
import { download } from "@/app/routeDownload";

// One chunk per screen, so the first load only brings what it shows.
export const LoginPage = lazy(() =>
  download(import("@/features/auth/components/LoginPage")).then((m) => ({
    default: m.LoginPage,
  })),
);
export const HomePage = lazy(() =>
  download(import("@/app/pages/HomePage")).then((m) => ({
    default: m.HomePage,
  })),
);
export const BoardPage = lazy(() =>
  download(import("@/features/board/components/BoardPage")).then((m) => ({
    default: m.BoardPage,
  })),
);
export const CandidateDetailPage = lazy(() =>
  download(import("@/features/candidates/components/CandidateDetailPage")).then(
    (m) => ({
      default: m.CandidateDetailPage,
    }),
  ),
);
export const CandidatesPage = lazy(() =>
  download(import("@/features/candidates/components/CandidatesPage")).then(
    (m) => ({
      default: m.CandidatesPage,
    }),
  ),
);
export const CreateCandidatePage = lazy(() =>
  download(import("@/features/candidates/components/CreateCandidatePage")).then(
    (m) => ({
      default: m.CreateCandidatePage,
    }),
  ),
);
export const EditCandidatePage = lazy(() =>
  download(import("@/features/candidates/components/EditCandidatePage")).then(
    (m) => ({
      default: m.EditCandidatePage,
    }),
  ),
);
export const CreateJobPage = lazy(() =>
  download(import("@/features/jobs/components/CreateJobPage")).then((m) => ({
    default: m.CreateJobPage,
  })),
);
export const EditJobPage = lazy(() =>
  download(import("@/features/jobs/components/EditJobPage")).then((m) => ({
    default: m.EditJobPage,
  })),
);
export const JobsPage = lazy(() =>
  download(import("@/features/jobs/components/JobsPage")).then((m) => ({
    default: m.JobsPage,
  })),
);
export const MetricsPage = lazy(() =>
  download(import("@/features/metrics/components/MetricsPage")).then((m) => ({
    default: m.MetricsPage,
  })),
);
export const UsersPage = lazy(() =>
  download(import("@/features/users/components/UsersPage")).then((m) => ({
    default: m.UsersPage,
  })),
);

// The condition is replaced at build time, which drops the import in production.
export const ThemePreviewPage = import.meta.env.DEV
  ? lazy(() =>
      download(import("@/app/pages/ThemePreviewPage")).then((m) => ({
        default: m.ThemePreviewPage,
      })),
    )
  : () => null;
