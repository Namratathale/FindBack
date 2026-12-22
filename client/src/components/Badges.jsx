import { Link } from 'react-router-dom';
import { AlertCircle, Clock, MapPin, Tag } from 'lucide-react';
import { formatCategory, formatRelativeDate, getZoneLabel } from '../utils/format.js';

export function TypeBadge({ type }) {
  const isLost = type === 'lost';
  return (
    <span
      className={[
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide',
        isLost ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200' : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
      ].join(' ')}
    >
      {isLost ? 'Lost' : 'Found'}
    </span>
  );
}

export function StatusBadge({ status }) {
  const styles = {
    OPEN: 'bg-sky-50 text-sky-700 ring-sky-200',
    CLAIMED: 'bg-amber-50 text-amber-800 ring-amber-200',
    RETURNED: 'bg-slate-100 text-slate-700 ring-slate-300',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${
        styles[status] || styles.OPEN
      }`}
    >
      {status}
    </span>
  );
}

export function ClaimStatusBadge({ status }) {
  const styles = {
    PENDING: 'bg-amber-50 text-amber-800 ring-amber-200',
    APPROVED: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    REJECTED: 'bg-rose-50 text-rose-700 ring-rose-200',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${
        styles[status] || 'bg-slate-100 text-slate-700 ring-slate-200'
      }`}
    >
      {status}
    </span>
  );
}

export function ScoreBadge({ score }) {
  const tone =
    score >= 70
      ? 'bg-emerald-600 text-white'
      : score >= 45
      ? 'bg-indigo-600 text-white'
      : 'bg-slate-600 text-white';

  return (
    <span className={`inline-flex items-center rounded-lg px-2.5 py-1 text-sm font-bold tabular-nums ${tone}`}>
      {score}
      <span className="ml-0.5 text-xs font-normal opacity-80">/100</span>
    </span>
  );
}

export function ItemCard({ item, zones = [] }) {
  return (
    <Link
      to={`/items/${item._id}`}
      className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
    >
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TypeBadge type={item.type} />
            <StatusBadge status={item.status} />
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            <Clock className="h-3.5 w-3.5" />
            {formatRelativeDate(item.occurredAt)}
          </span>
        </div>

        <h3 className="text-base font-semibold text-slate-900 group-hover:text-indigo-700">
          {item.title}
        </h3>
        {item.description && (
          <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">{item.description}</p>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Tag className="h-3.5 w-3.5 text-slate-400" />
          {formatCategory(item.category)}
          {item.color ? ` · ${item.color}` : ''}
        </span>
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5 text-slate-400" />
          {getZoneLabel(item.zone, zones)}
        </span>
      </div>
    </Link>
  );
}

export function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-sm text-slate-500">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-indigo-600" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      {description && <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
      <div className="flex items-center gap-2">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg bg-white px-3 py-1 text-xs font-semibold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100"
        >
          Retry
        </button>
      )}
    </div>
  );
}
