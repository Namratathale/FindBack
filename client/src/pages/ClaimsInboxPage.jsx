import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ExternalLink, XCircle } from 'lucide-react';
import { api } from '../api/client.js';
import { useMeta } from '../context/MetaContext.jsx';
import { formatCategory, formatDateTime, getZoneLabel } from '../utils/format.js';
import {
  ClaimStatusBadge,
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
  StatusBadge,
  TypeBadge,
} from '../components/Badges.jsx';

const TABS = ['PENDING', 'ALL', 'APPROVED', 'REJECTED'];

export default function ClaimsInboxPage() {
  const { meta, refreshStats } = useMeta();
  const zones = meta?.zones || [];

  const [tab, setTab] = useState('PENDING');
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [notes, setNotes] = useState({});
  const [resolvingId, setResolvingId] = useState('');

  const loadClaims = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = tab === 'ALL' ? undefined : { status: tab };
      const res = await api.listClaims(params);
      setClaims(res.claims || []);
    } catch (err) {
      setError(err.message || 'Failed to load claims.');
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    loadClaims();
  }, [loadClaims]);

  async function handleResolve(claimId, status) {
    setResolvingId(claimId);
    setError('');
    setNotice('');
    try {
      await api.resolveClaim(claimId, {
        status,
        resolutionNote: (notes[claimId] || '').trim(),
      });
      setNotice(
        status === 'APPROVED'
          ? 'Claim approved — item locked as CLAIMED and competing pending claims auto-rejected.'
          : 'Claim rejected.'
      );
      await Promise.all([loadClaims(), refreshStats()]);
    } catch (err) {
      setError(err.message || 'Failed to resolve claim.');
      await loadClaims();
    } finally {
      setResolvingId('');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Claims Inbox</h1>
        <p className="text-sm text-slate-500">
          Approving a claim atomically locks its item as CLAIMED and rejects rival pending claims.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setTab(status)}
            className={[
              'rounded-lg px-3.5 py-2 text-xs font-semibold tracking-wide transition',
              tab === status
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
            ].join(' ')}
          >
            {status}
          </button>
        ))}
      </div>

      {error && <ErrorBanner message={error} onRetry={loadClaims} />}
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading claims..." />
      ) : claims.length === 0 ? (
        <EmptyState
          title={`No ${tab === 'ALL' ? '' : tab.toLowerCase() + ' '}claims`}
          description="Submitted ownership claims will appear here for review."
        />
      ) : (
        <div className="space-y-4">
          {claims.map((claim) => {
            const linked = claim.itemId;
            return (
              <div
                key={claim._id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-semibold text-slate-900">
                        {claim.claimantName}
                      </span>
                      <ClaimStatusBadge status={claim.status} />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Submitted {formatDateTime(claim.createdAt)}
                      {claim.resolvedAt ? ` · Resolved ${formatDateTime(claim.resolvedAt)}` : ''}
                    </p>
                  </div>

                  {linked?._id && (
                    <Link
                      to={`/items/${linked._id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-50"
                    >
                      View Item <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>

                {linked?.title && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <TypeBadge type={linked.type} />
                    <StatusBadge status={linked.status} />
                    <span className="font-semibold text-slate-800">{linked.title}</span>
                    <span>· {formatCategory(linked.category)}</span>
                    <span>· {getZoneLabel(linked.zone, zones)}</span>
                  </div>
                )}

                <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                  {claim.proofMessage}
                </p>

                {claim.resolutionNote && (
                  <p className="mt-2 text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">Note:</span>{' '}
                    {claim.resolutionNote}
                  </p>
                )}

                {claim.status === 'PENDING' && (
                  <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row">
                    <input
                      type="text"
                      maxLength={500}
                      placeholder="Optional resolution note..."
                      value={notes[claim._id] || ''}
                      onChange={(e) =>
                        setNotes((prev) => ({ ...prev, [claim._id]: e.target.value }))
                      }
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={resolvingId === claim._id}
                        onClick={() => handleResolve(claim._id, 'APPROVED')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={resolvingId === claim._id}
                        onClick={() => handleResolve(claim._id, 'REJECTED')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                      >
                        <XCircle className="h-4 w-4" />
                        Reject
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
