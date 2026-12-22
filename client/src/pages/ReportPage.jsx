import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Lock, Save } from 'lucide-react';
import { api } from '../api/client.js';
import { useMeta } from '../context/MetaContext.jsx';
import { formatCategory, toDateTimeLocal } from '../utils/format.js';
import { ErrorBanner, LoadingSpinner } from '../components/Badges.jsx';

function defaultForm(meta) {
  return {
    type: 'lost',
    title: '',
    description: '',
    category: meta?.categories?.[0] || 'wallet',
    color: '',
    zone: meta?.zones?.[0]?.id || 'library',
    locationDetail: '',
    occurredAt: toDateTimeLocal(),
    reporterName: '',
    reporterContact: '',
  };
}

export default function ReportPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { meta, refreshStats } = useMeta();

  const [form, setForm] = useState(() => defaultForm(meta));
  const [itemStatus, setItemStatus] = useState('OPEN');
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (!isEdit) {
      setForm(defaultForm(meta));
      setItemStatus('OPEN');
      setLoading(false);
      setError('');
      setFieldErrors({});
      return;
    }

    let active = true;
    async function loadItem() {
      setLoading(true);
      setError('');
      try {
        const { item } = await api.getItem(id);
        if (!active) return;
        setItemStatus(item.status);
        setForm({
          type: item.type,
          title: item.title || '',
          description: item.description || '',
          category: item.category || 'other',
          color: item.color || '',
          zone: item.zone || 'library',
          locationDetail: item.locationDetail || '',
          occurredAt: toDateTimeLocal(item.occurredAt),
          reporterName: item.reporterName || '',
          reporterContact: '', // Hidden by API select: false — only send if changed.
        });
      } catch (err) {
        if (active) setError(err.message || 'Could not load item for editing.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadItem();
    return () => {
      active = false;
    };
  }, [id, isEdit, meta]);

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setFieldErrors({});

    if (!form.occurredAt || Number.isNaN(Date.parse(form.occurredAt))) {
      setFieldErrors({ occurredAt: 'Please pick a valid date and time.' });
      return;
    }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
      color: form.color.trim(),
      zone: form.zone,
      locationDetail: form.locationDetail.trim(),
      occurredAt: new Date(form.occurredAt).toISOString(),
      reporterName: form.reporterName.trim(),
    };

    if (!isEdit) {
      payload.type = form.type;
      payload.reporterContact = form.reporterContact.trim();
    } else if (form.reporterContact.trim() !== '') {
      payload.reporterContact = form.reporterContact.trim();
    }

    setSubmitting(true);
    try {
      const res = isEdit ? await api.updateItem(id, payload) : await api.createItem(payload);
      await refreshStats();
      navigate(`/items/${res.item._id}`);
    } catch (err) {
      setError(err.message || 'Failed to save report.');
      if (Array.isArray(err.details) && err.details.length > 0) {
        const mapped = {};
        for (const issue of err.details) {
          if (issue.field && !mapped[issue.field]) {
            mapped[issue.field] = issue.message;
          }
        }
        setFieldErrors(mapped);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <LoadingSpinner label="Loading item..." />;
  }

  const isReturnedLocked = isEdit && itemStatus === 'RETURNED';

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          to={isEdit ? `/items/${id}` : '/browse'}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" />
          {isEdit ? 'Back to item' : 'Back to browse'}
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          {isEdit ? 'Edit Report' : 'Report a Lost or Found Item'}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Clear color, zone, and description details help the scorer surface accurate matches.
        </p>
      </div>

      {isReturnedLocked && (
        <ErrorBanner message="This item has already been RETURNED and can no longer be edited." />
      )}
      {error && <ErrorBanner message={error} />}

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        {/* Type toggle */}
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">Report Type</label>
          <div className="grid grid-cols-2 gap-3">
            {['lost', 'found'].map((option) => {
              const selected = form.type === option;
              return (
                <button
                  key={option}
                  type="button"
                  disabled={isEdit}
                  onClick={() => setField('type', option)}
                  className={[
                    'rounded-xl border px-4 py-2.5 text-sm font-semibold transition',
                    selected
                      ? option === 'lost'
                        ? 'border-rose-500 bg-rose-50 text-rose-700'
                        : 'border-emerald-500 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100',
                    isEdit ? 'cursor-not-allowed opacity-70' : '',
                  ].join(' ')}
                >
                  {option === 'lost' ? 'I Lost Something' : 'I Found Something'}
                </button>
              );
            })}
          </div>
          {isEdit && (
            <p className="mt-1 text-xs text-slate-500">Item type cannot be changed after creation.</p>
          )}
        </div>

        {/* Title */}
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="title">
            Title *
          </label>
          <input
            id="title"
            type="text"
            required
            minLength={2}
            maxLength={120}
            disabled={isReturnedLocked}
            value={form.title}
            onChange={(e) => setField('title', e.target.value)}
            placeholder="e.g. Navy steel water bottle"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
          {fieldErrors.title && <p className="mt-1 text-xs text-rose-600">{fieldErrors.title}</p>}
        </div>

        {/* Category + Color */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="category">
              Category *
            </label>
            <select
              id="category"
              disabled={isReturnedLocked}
              value={form.category}
              onChange={(e) => setField('category', e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            >
              {(meta?.categories || []).map((c) => (
                <option key={c} value={c}>
                  {formatCategory(c)}
                </option>
              ))}
            </select>
            {fieldErrors.category && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.category}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="color">
              Color
            </label>
            <input
              id="color"
              type="text"
              maxLength={40}
              disabled={isReturnedLocked}
              value={form.color}
              onChange={(e) => setField('color', e.target.value)}
              placeholder="e.g. navy, charcoal, silver"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            {meta?.colorFamilies && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {meta.colorFamilies.slice(0, 8).map((family) => (
                  <button
                    key={family}
                    type="button"
                    disabled={isReturnedLocked}
                    onClick={() => setField('color', family)}
                    className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                  >
                    {family}
                  </button>
                ))}
              </div>
            )}
            {fieldErrors.color && <p className="mt-1 text-xs text-rose-600">{fieldErrors.color}</p>}
          </div>
        </div>

        {/* Zone + Date */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="zone">
              Campus Zone *
            </label>
            <select
              id="zone"
              disabled={isReturnedLocked}
              value={form.zone}
              onChange={(e) => setField('zone', e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            >
              {(meta?.zones || []).map((z) => (
                <option key={z.id} value={z.id}>
                  {z.label}
                </option>
              ))}
            </select>
            {fieldErrors.zone && <p className="mt-1 text-xs text-rose-600">{fieldErrors.zone}</p>}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="occurredAt">
              Date & Time {form.type === 'lost' ? 'Lost' : 'Found'} *
            </label>
            <input
              id="occurredAt"
              type="datetime-local"
              required
              disabled={isReturnedLocked}
              value={form.occurredAt}
              onChange={(e) => setField('occurredAt', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            {fieldErrors.occurredAt && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.occurredAt}</p>
            )}
          </div>
        </div>

        {/* Location detail */}
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="locationDetail">
            Exact Spot (optional)
          </label>
          <input
            id="locationDetail"
            type="text"
            maxLength={150}
            disabled={isReturnedLocked}
            value={form.locationDetail}
            onChange={(e) => setField('locationDetail', e.target.value)}
            placeholder="e.g. Second floor quiet study desks near window"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
          {fieldErrors.locationDetail && (
            <p className="mt-1 text-xs text-rose-600">{fieldErrors.locationDetail}</p>
          )}
        </div>

        {/* Description */}
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="description">
            Description
          </label>
          <textarea
            id="description"
            rows={3}
            maxLength={1000}
            disabled={isReturnedLocked}
            value={form.description}
            onChange={(e) => setField('description', e.target.value)}
            placeholder="Mention distinguishing marks, stickers, brand, or contents (avoid secrets you'll use to verify ownership)."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
          {fieldErrors.description && (
            <p className="mt-1 text-xs text-rose-600">{fieldErrors.description}</p>
          )}
        </div>

        {/* Reporter info */}
        <div className="grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="reporterName">
              Your Name *
            </label>
            <input
              id="reporterName"
              type="text"
              required
              minLength={2}
              maxLength={80}
              disabled={isReturnedLocked}
              value={form.reporterName}
              onChange={(e) => setField('reporterName', e.target.value)}
              placeholder="e.g. Riya Deshmukh"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            {fieldErrors.reporterName && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.reporterName}</p>
            )}
          </div>

          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-slate-700"
              htmlFor="reporterContact"
            >
              Contact (Email / Phone) {isEdit ? '(optional)' : '*'}
            </label>
            <input
              id="reporterContact"
              type="text"
              required={!isEdit}
              minLength={isEdit ? undefined : 3}
              maxLength={120}
              disabled={isReturnedLocked}
              value={form.reporterContact}
              onChange={(e) => setField('reporterContact', e.target.value)}
              placeholder={isEdit ? 'Leave blank to keep existing' : 'e.g. riya@example.edu'}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            {fieldErrors.reporterContact && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.reporterContact}</p>
            )}
          </div>
        </div>

        <p className="flex items-center gap-1.5 text-xs text-slate-500">
          <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          Contact details are stored privately and never returned by public API endpoints.
        </p>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Link
            to={isEdit ? `/items/${id}` : '/browse'}
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting || isReturnedLocked}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Submit Report'}
          </button>
        </div>
      </form>
    </div>
  );
}
