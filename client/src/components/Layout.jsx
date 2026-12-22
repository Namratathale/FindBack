import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Compass, Inbox, Menu, PlusCircle, Search, X } from 'lucide-react';
import { useMeta } from '../context/MetaContext.jsx';

function navLinkClass({ isActive }) {
  return [
    'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition',
    isActive
      ? 'bg-indigo-50 text-indigo-700'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
  ].join(' ');
}

export default function Layout({ children }) {
  const { stats } = useMeta();
  const [menuOpen, setMenuOpen] = useState(false);
  const pendingCount = stats?.pendingClaims ?? 0;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 text-slate-900">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Compass className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold tracking-tight">FindBack</span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            <NavLink to="/" end className={navLinkClass}>
              Dashboard
            </NavLink>
            <NavLink to="/browse" className={navLinkClass}>
              <Search className="h-4 w-4" />
              Browse
            </NavLink>
            <NavLink to="/claims" className={navLinkClass}>
              <Inbox className="h-4 w-4" />
              Claims
              {pendingCount > 0 && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                  {pendingCount}
                </span>
              )}
            </NavLink>
            <Link
              to="/report"
              className="ml-2 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <PlusCircle className="h-4 w-4" />
              Report Item
            </Link>
          </nav>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 md:hidden"
            aria-label="Toggle navigation"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {menuOpen && (
          <nav className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1">
              <NavLink to="/" end className={navLinkClass} onClick={() => setMenuOpen(false)}>
                Dashboard
              </NavLink>
              <NavLink to="/browse" className={navLinkClass} onClick={() => setMenuOpen(false)}>
                <Search className="h-4 w-4" />
                Browse Items
              </NavLink>
              <NavLink to="/claims" className={navLinkClass} onClick={() => setMenuOpen(false)}>
                <Inbox className="h-4 w-4" />
                Claims Inbox
                {pendingCount > 0 && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                    {pendingCount}
                  </span>
                )}
              </NavLink>
              <Link
                to="/report"
                onClick={() => setMenuOpen(false)}
                className="mt-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <PlusCircle className="h-4 w-4" />
                Report Item
              </Link>
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:px-6">
          <p>FindBack — Campus Lost & Found with BFS zone matching</p>
          <p>Public API responses exclude reporter and claimant contact details.</p>
        </div>
      </footer>
    </div>
  );
}
