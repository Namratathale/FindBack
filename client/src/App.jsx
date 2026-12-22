import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { MetaProvider, useMeta } from './context/MetaContext.jsx';
import Layout from './components/Layout.jsx';
import { EmptyState, ErrorBanner, LoadingSpinner } from './components/Badges.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import BrowsePage from './pages/BrowsePage.jsx';
import ReportPage from './pages/ReportPage.jsx';
import ItemDetailPage from './pages/ItemDetailPage.jsx';
import ClaimsInboxPage from './pages/ClaimsInboxPage.jsx';

function AppRoutes() {
  const { loading, error, reload } = useMeta();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingSpinner label="Connecting to FindBack API..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto flex min-h-screen max-w-lg items-center px-4">
        <div className="w-full space-y-4">
          <h1 className="text-xl font-bold text-slate-900">FindBack couldn't load</h1>
          <ErrorBanner message={error} onRetry={reload} />
          <p className="text-xs text-slate-500">
            Make sure the Express server is running on port 5000 (<code>npm run dev</code> in{' '}
            <code>server/</code>).
          </p>
        </div>
      </div>
    );
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/browse" element={<BrowsePage />} />
        <Route path="/report" element={<ReportPage />} />
        <Route path="/items/:id" element={<ItemDetailPage />} />
        <Route path="/items/:id/edit" element={<ReportPage />} />
        <Route path="/claims" element={<ClaimsInboxPage />} />
        <Route
          path="*"
          element={
            <EmptyState
              title="Page not found"
              description="The page you're looking for doesn't exist."
              action={
                <Link
                  to="/"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Go to Dashboard
                </Link>
              }
            />
          }
        />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <MetaProvider>
        <AppRoutes />
      </MetaProvider>
    </BrowserRouter>
  );
}
