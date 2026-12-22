import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, Map, PlusCircle, Search, ShieldCheck } from 'lucide-react';
import { api } from '../api/client.js';
import { useMeta } from '../context/MetaContext.jsx';
import { ErrorBanner, ItemCard, LoadingSpinner } from '../components/Badges.jsx';

const ZONE_COORDS = {
  parking: { x: 75, y: 195 },
  'main-gate': { x: 75, y: 115 },
  lobby: { x: 195, y: 115 },
  library: { x: 315, y: 60 },
  cafeteria: { x: 315, y: 170 },
  'lab-block': { x: 445, y: 60 },
  auditorium: { x: 445, y: 170 },
  'annex-gate': { x: 580, y: 75 },
  'annex-office': { x: 580, y: 165 },
};

const ZONE_EDGES = [
  ['parking', 'main-gate'],
  ['main-gate', 'lobby'],
  ['lobby', 'library'],
  ['lobby', 'cafeteria'],
  ['library', 'lab-block'],
  ['cafeteria', 'auditorium'],
  ['lab-block', 'auditorium'],
  ['annex-gate', 'annex-office'],
];

export default function DashboardPage() {
  const { meta, stats, refreshStats } = useMeta();
  const [recentItems, setRecentItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadDashboard() {
    setLoading(true);
    setError('');
    try {
      const [itemsRes] = await Promise.all([api.listItems({ limit: 6 }), refreshStats()]);
      setRecentItems(itemsRes.items || []);
    } catch (err) {
      setError(err.message || 'Failed to load recent items.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  const statCards = [
    { label: 'Open Lost', value: stats?.openLost ?? 0, accent: 'text-rose-600 bg-rose-50', icon: Search },
    { label: 'Open Found', value: stats?.openFound ?? 0, accent: 'text-emerald-600 bg-emerald-50', icon: CheckCircle2 },
    { label: 'Pending Claims', value: stats?.pendingClaims ?? 0, accent: 'text-amber-600 bg-amber-50', icon: Clock },
    { label: 'Returned', value: stats?.returned ?? 0, accent: 'text-indigo-600 bg-indigo-50', icon: ShieldCheck },
  ];

  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-900 p-8 text-white shadow-sm sm:p-10">
        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-200">
          Smart Campus Lost & Found
        </p>
        <h1 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
          Reunite lost items using zone-graph & color matching.
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-indigo-100 sm:text-base">
          Every report is scored out of 100 across color family aliases, BFS corridor hops, time
          proximity, and keyword overlap — while keeping reporter contact info protected.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/report"
            className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-indigo-700 shadow-sm hover:bg-indigo-50"
          >
            <PlusCircle className="h-4 w-4" />
            Report Lost / Found
          </Link>
          <Link
            to="/browse"
            className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-5 py-2.5 text-sm font-semibold text-white ring-1 ring-white/25 hover:bg-white/20"
          >
            <Search className="h-4 w-4" />
            Browse All Items
          </Link>
        </div>
      </section>

      {/* Stats */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {statCards.map(({ label, value, accent, icon: Icon }) => (
          <div
            key={label}
            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div>
              <p className="text-xs font-medium text-slate-500">{label}</p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-slate-900">{value}</p>
            </div>
            <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${accent}`}>
              <Icon className="h-5 w-5" />
            </span>
          </div>
        ))}
      </section>

      {/* Interactive Campus Zone Map */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              Campus Zone Graph
            </h2>
            <p className="text-sm text-slate-500">
              Click any zone to filter reports. Match distance is calculated via BFS shortest path.
            </p>
          </div>
          <Link
            to="/browse"
            className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700"
          >
            View all zones <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <svg
            viewBox="0 0 650 240"
            className="h-56 w-full min-w-[560px] rounded-xl bg-slate-50"
            role="img"
            aria-label="Campus zone adjacency graph"
          >
            <line
              x1="518"
              y1="20"
              x2="518"
              y2="220"
              stroke="#cbd5e1"
              strokeDasharray="5 5"
              strokeWidth="1.5"
            />
            <text x="580" y="28" textAnchor="middle" fill="#64748b" fontSize="11" fontWeight="600">
              Disconnected
            </text>
            {ZONE_EDGES.map(([a, b]) => (
              <line
                key={`${a}-${b}`}
                x1={ZONE_COORDS[a].x}
                y1={ZONE_COORDS[a].y}
                x2={ZONE_COORDS[b].x}
                y2={ZONE_COORDS[b].y}
                stroke="#94a3b8"
                strokeWidth="2.5"
              />
            ))}
            {(meta?.zones || []).map((zone) => {
              const pos = ZONE_COORDS[zone.id];
              if (!pos) return null;
              const isAnnex = zone.id.startsWith('annex');
              return (
                <Link key={zone.id} to={`/browse?zone=${zone.id}`}>
                  <g className="cursor-pointer">
                    <rect
                      x={pos.x - 46}
                      y={pos.y - 18}
                      width="92"
                      height="36"
                      rx="10"
                      fill={isAnnex ? '#fffbeb' : '#ffffff'}
                      stroke={isAnnex ? '#d97706' : '#4f46e5'}
                      strokeWidth="1.8"
                    />
                    <text
                      x={pos.x}
                      y={pos.y + 4}
                      textAnchor="middle"
                      fill={isAnnex ? '#92400e' : '#1e293b'}
                      fontSize="11"
                      fontWeight="600"
                    >
                      {zone.label}
                    </text>
                  </g>
                </Link>
              );
            })}
          </svg>
        </div>
      </section>

      {/* Recent items */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Recent Reports</h2>
          <Link
            to="/browse"
            className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700"
          >
            Browse all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {error && <ErrorBanner message={error} onRetry={loadDashboard} />}
        {loading ? (
          <LoadingSpinner label="Loading recent reports..." />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recentItems.map((item) => (
              <ItemCard key={item._id} item={item} zones={meta?.zones} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
