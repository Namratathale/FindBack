import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  Pencil,
  Route,
  Sparkles,
  Tag,
  Trash2,
  User,
  XCircle,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useMeta } from '../context/MetaContext.jsx';
import { formatCategory, formatDateTime, getZoneLabel } from '../utils/format.js';
import {
  ClaimStatusBadge,
  ErrorBanner,
  LoadingSpinner,
  ScoreBadge,
  StatusBadge,
  TypeBadge,
} from '../components/Badges.jsx';

const BREAKDOWN_META = [
  { key: 'color', label: 'Color', max: 30, color: 'bg-indigo-500' },
  { key: 'zone', label: 'Zone', max: 30, color: 'bg-emerald-500' },
  { key: 'time', label: 'Time', max: 20, color: 'bg-sky-500' },
  { key: 'keywords', label: 'Keywords', max: 20, color: 'bg-amber-500' },
];

export default function ItemDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { meta, refreshStats } = useMeta();
  const zones = meta?.zones || [];

  const [item, setItem] = useState(null);
  const [matches, setMatches] = useState([]);
  const [claims, setClaims] = useState([]);
  const [minScore, setMinScore] = useState(1);

  const [loading, setLoading] = useState(true);
  const [matchesLoading, setMatchesLoading] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busyAction, setBusyAction] = useState('');

  // Claim creation state
  const [claimForm, setClaimForm] = useState({
    claimantName: '',
    claimantContact: '',
    proofMessage: '',
  });
  const [claimError, setClaimError] = useState('');
  const [claimSubmitting, setClaimSubmitting] = useState(false);

  // Claim resolution note state
  const [notes, setNotes] = useState({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [itemRes, matchesRes, claimsRes] = await Promise.all([
        api.getItem(id),
        api.getItemMatches(id, { minScore }),
        api.getItemClaims(id),
      ]);
      setItem(itemRes.item);
      setMatches(matchesRes.matches || []);
      setClaims(claimsRes.claims || []);
    } catch (err) {
      setError(err.message || 'Failed to load item details.');
    } finally {
      setLoading(false);
    }
  }, [id, minScore]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleMinScoreChange(nextMin) {
    setMinScore(nextMin);
    setMatchesLoading(true);
    try {
      const res = await api.getItemMatches(id, { minScore: nextMin });
      setMatches(res.matches || []);
    } catch (err) {
      setActionError(err.message || 'Could not refresh matches.');
    } finally {
      setMatchesLoading(false);
    }
  }

  async function handleDelete() {
    setBusyAction('delete');
    setActionError('');
    try {
      await api.deleteItem(id);
      await refreshStats();
      navigate('/browse');
    } catch (err) {
      setActionError(err.message || 'Delete failed.');
      setBusyAction('');
      setConfirmDelete(false);
    }
  }

  async function handleMarkReturned() {
    setBusyAction('return');
    setActionError('');
    setActionNotice('');
    try {
      const res = await api.markItemReturned(id);
      setItem(res.item);
      setActionNotice('Item marked as RETURNED.');
      await refreshStats();
    } catch (err) {
      setActionError(err.message || 'Could not mark item returned.');
    } finally {
      setBusyAction('');
    }
  }

  async function handleCreateClaim(e) {
    e.preventDefault();
    setClaimError('');
    setActionNotice('');
    setClaimSubmitting(true);
    try {
      await api.createClaim(id, {
        claimantName: claimForm.claimantName.trim(),
        claimantContact: claimForm.claimantContact.trim(),
        proofMessage: claimForm.proofMessage.trim(),
      });
      setClaimForm({ claimantName: '', claimantContact: '', proofMessage: '' });
      setActionNotice('Claim submitted and queued for review.');
      const claimsRes = await api.getItemClaims(id);
      setClaims(claimsRes.claims || []);
      await refreshStats();
    } catch (err) {
      const detailMsg = err.details?.[0]?.message;
      setClaimError(detailMsg ? `${err.message} ${detailMsg}` : err.message || 'Claim failed.');
    } finally {
      setClaimSubmitting(false);
    }
  }

  async function handleResolveClaim(claimId, status) {
    setBusyAction(`claim-${claimId}`);
    setActionError('');
    setActionNotice('');
    try {
      await api.resolveClaim(claimId, {
        status,
        resolutionNote: (notes[claimId] || '').trim(),
      });
      setActionNotice(
        status === 'APPROVED'
          ? 'Claim approved. Item locked as CLAIMED and rival pending claims rejected.'
          : 'Claim rejected.'
      );
      await loadAll();
      await refreshStats();
    } catch (err) {
      setActionError(err.message || 'Failed to resolve claim.');
      await loadAll();
    } finally {
      setBusyAction('');
    }
  }

  if (loading) return <LoadingSpinner label="Loading item, matches, and claims..." />;
  if (error || !item) {
    return (
      <div className="space-y-4">
        <Link
          to="/browse"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" /> Back to browse
        </Link>
        <ErrorBanner message={error || 'Item not found.'} onRetry={loadAll} />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <Link
          to="/browse"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" /> Back to browse
        </Link>
      </div>

      {actionError && <ErrorBanner message={actionError} />}
      {actionNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {actionNotice}
        </div>
      )}

      {/* Item summary */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <TypeBadge type={item.type} />
              <StatusBadge status={item.status} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {item.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {item.status === 'CLAIMED' && (
              <button
                type="button"
                disabled={busyAction === 'return'}
                onClick={handleMarkReturned}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {busyAction === 'return' ? 'Updating...' : 'Mark Returned'}
              </button>
            )}
            {item.status !== 'RETURNED' && (
              <Link
                to={`/items/${item._id}/edit`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <Pencil className="h-4 w-4" />
                Edit
              </Link>
            )}
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={busyAction === 'delete'}
                  onClick={handleDelete}
                  className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  {busyAction === 'delete' ? 'Deleting...' : 'Confirm Delete'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        {item.description && (
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-slate-700 sm:text-base">
            {item.description}
          </p>
        )}

        <dl className="mt-6 grid gap-4 border-t border-slate-100 pt-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Tag className="h-3.5 w-3.5" /> Category & Color
            </dt>
            <dd className="mt-1 font-medium text-slate-900">
              {formatCategory(item.category)}
              {item.color ? ` · ${item.color}` : ' · Unspecified'}
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <MapPin className="h-3.5 w-3.5" /> Zone & Spot
            </dt>
            <dd className="mt-1 font-medium text-slate-900">
              {getZoneLabel(item.zone, zones)}
              {item.locationDetail ? (
                <span className="block text-xs font-normal text-slate-500">
                  {item.locationDetail}
                </span>
              ) : null}
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Clock className="h-3.5 w-3.5" /> {item.type === 'lost' ? 'Lost At' : 'Found At'}
            </dt>
            <dd className="mt-1 font-medium text-slate-900">{formatDateTime(item.occurredAt)}</dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <User className="h-3.5 w-3.5" /> Reported By
            </dt>
            <dd className="mt-1 font-medium text-slate-900">
              {item.reporterName}
              <span className="mt-0.5 flex items-center gap-1 text-xs font-normal text-slate-500">
                <Lock className="h-3 w-3" /> Contact hidden
              </span>
            </dd>
          </div>
        </dl>
      </section>

      {/* Smart Matches */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <Sparkles className="h-5 w-5 text-indigo-600" />
              Smart Matches ({item.type === 'lost' ? 'Found' : 'Lost'} candidates)
            </h2>
            <p className="text-sm text-slate-500">
              Opposite-type OPEN items in {formatCategory(item.category)}, ranked by match scorer.
            </p>
          </div>

          <div className="flex items-center gap-2 text-sm">
            <label htmlFor="minScore" className="text-slate-500">
              Min score:
            </label>
            <select
              id="minScore"
              value={minScore}
              onChange={(e) => handleMinScoreChange(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium focus:border-indigo-500 focus:outline-none"
            >
              <option value={1}>1+ (All)</option>
              <option value={25}>25+ (Fair)</option>
              <option value={45}>45+ (Good)</option>
              <option value={70}>70+ (Strong)</option>
            </select>
          </div>
        </div>

        {matchesLoading ? (
          <LoadingSpinner label="Recalculating matches..." />
        ) : matches.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500">
            No matching opposite-type OPEN items met the {minScore}+ score threshold.
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {matches.map((match) => (
              <div
                key={match.item._id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <Link
                        to={`/items/${match.item._id}`}
                        className="text-base font-semibold text-slate-900 hover:text-indigo-700"
                      >
                        {match.item.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {getZoneLabel(match.item.zone, zones)} ·{' '}
                        {match.item.color || 'No color'} · {formatDateTime(match.item.occurredAt)}
                      </p>
                    </div>
                    <ScoreBadge score={match.score} />
                  </div>

                  {/* BFS Zone Path */}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                    <Route className="h-3.5 w-3.5 text-slate-400" />
                    {match.zoneHops === null ? (
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                        Unreachable zone (disconnected annex)
                      </span>
                    ) : (
                      <>
                        <span className="font-medium text-slate-600">
                          {match.zoneHops} {match.zoneHops === 1 ? 'hop' : 'hops'}:
                        </span>
                        {match.zonePath.map((z, idx) => (
                          <span key={`${z}-${idx}`} className="inline-flex items-center gap-1">
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                              {getZoneLabel(z, zones)}
                            </span>
                            {idx < match.zonePath.length - 1 && (
                              <span className="text-slate-400">→</span>
                            )}
                          </span>
                        ))}
                      </>
                    )}
                  </div>

                  {/* Breakdown bars */}
                  <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-4">
                    {BREAKDOWN_META.map(({ key, label, max, color }) => {
                      const val = match.breakdown?.[key] ?? 0;
                      const pct = Math.round((val / max) * 100);
                      return (
                        <div key={key}>
                          <div className="mb-1 flex justify-between text-xs">
                            <span className="text-slate-500">{label}</span>
                            <span className="font-semibold tabular-nums text-slate-700">
                              {val}/{max}
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full ${color}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Reasons */}
                  {match.reasons?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {match.reasons.map((reason) => (
                        <span
                          key={reason}
                          className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs text-indigo-700"
                        >
                          {reason}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Claims Section */}
      <section className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          <h2 className="text-lg font-semibold text-slate-900">
            Claims ({claims.length})
          </h2>

          {claims.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center text-sm text-slate-500">
              No claims submitted for this item yet.
            </div>
          ) : (
            <div className="space-y-3">
              {claims.map((claim) => (
                <div
                  key={claim._id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900">{claim.claimantName}</span>
                      <ClaimStatusBadge status={claim.status} />
                    </div>
                    <span className="text-xs text-slate-500">{formatDateTime(claim.createdAt)}</span>
                  </div>

                  <p className="mt-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                    {claim.proofMessage}
                  </p>

                  {claim.resolutionNote && (
                    <p className="mt-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-700">Resolution note:</span>{' '}
                      {claim.resolutionNote}
                    </p>
                  )}

                  {claim.status === 'PENDING' && (
                    <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                      <input
                        type="text"
                        maxLength={500}
                        placeholder="Optional verification note..."
                        value={notes[claim._id] || ''}
                        onChange={(e) =>
                          setNotes((prev) => ({ ...prev, [claim._id]: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busyAction === `claim-${claim._id}`}
                          onClick={() => handleResolveClaim(claim._id, 'APPROVED')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve Claim
                        </button>
                        <button
                          type="button"
                          disabled={busyAction === `claim-${claim._id}`}
                          onClick={() => handleResolveClaim(claim._id, 'REJECTED')}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Submit claim form */}
        <div className="lg:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-base font-semibold text-slate-900">Submit Ownership Claim</h3>
            {item.status !== 'OPEN' ? (
              <p className="mt-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
                This item is currently <strong>{item.status}</strong>. New claims are only accepted
                for OPEN items.
              </p>
            ) : (
              <form onSubmit={handleCreateClaim} className="mt-4 space-y-3">
                {claimError && <ErrorBanner message={claimError} />}
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700" htmlFor="cName">
                    Your Name *
                  </label>
                  <input
                    id="cName"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={claimForm.claimantName}
                    onChange={(e) =>
                      setClaimForm((prev) => ({ ...prev, claimantName: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700" htmlFor="cContact">
                    Contact (Email / Phone) *
                  </label>
                  <input
                    id="cContact"
                    type="text"
                    required
                    minLength={3}
                    maxLength={120}
                    value={claimForm.claimantContact}
                    onChange={(e) =>
                      setClaimForm((prev) => ({ ...prev, claimantContact: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label className="font-medium text-slate-700" htmlFor="cProof">
                      Proof of Ownership *
                    </label>
                    <span
                      className={
                        claimForm.proofMessage.trim().length >= 10
                          ? 'text-emerald-600'
                          : 'text-slate-400'
                      }
                    >
                      {claimForm.proofMessage.trim().length} / 10 min chars
                    </span>
                  </div>
                  <textarea
                    id="cProof"
                    rows={3}
                    required
                    minLength={10}
                    maxLength={1000}
                    placeholder="Describe a unique detail only the owner knows (sticker, initials, passcode screen, contents)..."
                    value={claimForm.proofMessage}
                    onChange={(e) =>
                      setClaimForm((prev) => ({ ...prev, proofMessage: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={claimSubmitting}
                  className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {claimSubmitting ? 'Submitting...' : 'Submit Claim'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
