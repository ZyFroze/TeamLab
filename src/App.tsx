import { FavoritesPage,YearReviewPage } from "./pages/AccountInsightsPages";
import {AccountGate, AccountPage, LabPage} from "./CampusPages";
import { Suspense,lazy,Component, type ErrorInfo, type ReactNode } from "react";
import { HashRouter, BrowserRouter as OnlineRouter, Route, Routes } from "react-router-dom";
// 离线模式切换哈希路由的代码由 OpenAI Codex（GPT-6 系列）辅助生成。
const BrowserRouter=window.location.protocol==="file:"?HashRouter:OnlineRouter;
import { AppProvider } from "./AppContext";
import { Layout } from "./components";
const ApplyPage = lazy(() => import("./pages/ApplyPage").then(module => ({default:module.ApplyPage})));
const DiscoverPage = lazy(() => import("./pages/DiscoverPage").then(module => ({default:module.DiscoverPage})));
const GuidePage = lazy(() => import("./pages/GuidePage").then(module => ({default:module.GuidePage})));
import { HomePage } from "./pages/HomePage";
const MyProjectsPage = lazy(() => import("./pages/MyProjectsPage").then(module => ({default:module.MyProjectsPage})));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage").then(module => ({default:module.NotFoundPage})));
const ProfilePage = lazy(() => import("./pages/ProfilePage").then(module => ({default:module.ProfilePage})));
const ProjectDetailPage = lazy(() => import("./pages/ProjectDetailPage").then(module => ({default:module.ProjectDetailPage})));
const PublishPage = lazy(() => import("./pages/PublishPage").then(module => ({default:module.PublishPage})));
const SettingsPage = lazy(() => import("./pages/SettingsPage").then(module => ({default:module.SettingsPage})));

export default function App() {
  return (
    <BrowserRouter>
      <ErrorBoundary>
        <AppProvider>
          <Suspense fallback={<p className="container" role="status">页面加载中…</p>}><Routes>
            <Route element={<Layout />}>
              <Route index element={<HomePage />} />
              <Route path="index.html" element={<HomePage />} />
              <Route path="account" element={<AccountPage />} />
              <Route path="favorites" element={<AccountGate><FavoritesPage/></AccountGate>} />
              <Route path="year-review" element={<AccountGate><YearReviewPage/></AccountGate>} />
              <Route path="lab" element={<LabPage />} />
              <Route path="discover" element={<DiscoverPage />} />
              <Route path="projects/:projectId" element={<ProjectDetailPage />} />
              <Route path="projects/:projectId/apply" element={<AccountGate><ApplyPage /></AccountGate>} />
              <Route path="publish" element={<AccountGate><PublishPage /></AccountGate>} />
              <Route path="profile" element={<AccountGate><ProfilePage /></AccountGate>} />
              <Route path="me" element={<AccountGate><MyProjectsPage /></AccountGate>} />
              <Route path="guide" element={<GuidePage />} />
              <Route path="settings" element={<AccountGate><SettingsPage /></AccountGate>} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes></Suspense>
        </AppProvider>
      </ErrorBoundary>
    </BrowserRouter>
  );
}

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("TeamLab route error", error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="container page not-found">
          <span>应用错误</span>
          <h1>页面加载失败</h1>
          <p>{this.state.error.message}</p>
          <button
            type="button"
            className="button button-primary"
            onClick={() => window.location.reload()}
          >
            重新加载
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
