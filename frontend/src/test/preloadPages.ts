// Loads every page module while the test file is collected, so the first render
// of a route does not spend the findBy*/waitFor time on loading the module.
// Keep it in step with src/app/lazyPages.tsx. A test about the download itself
// opts out with vi.mock("@/test/preloadPages", () => ({})).
import "@/app/pages/HomePage";
import "@/app/pages/ThemePreviewPage";
import "@/features/auth/components/LoginPage";
import "@/features/board/components/BoardPage";
import "@/features/candidates/components/CandidateDetailPage";
import "@/features/candidates/components/CandidatesPage";
import "@/features/candidates/components/CreateCandidatePage";
import "@/features/candidates/components/EditCandidatePage";
import "@/features/jobs/components/CreateJobPage";
import "@/features/jobs/components/EditJobPage";
import "@/features/jobs/components/JobsPage";
import "@/features/metrics/components/MetricsPage";
import "@/features/users/components/UsersPage";
