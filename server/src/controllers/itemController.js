import { Item } from '../models/Item.js';
import { Claim } from '../models/Claim.js';
import { rankMatches } from '../services/matchScorer.js';
import { AppError } from '../utils/AppError.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function sanitizeItem(doc) {
  const item = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete item.reporterContact;
  return item;
}

export async function listItems(req, res) {
  const { type, category, zone, status, q, page, limit } = req.validated.query;

  const filter = {};
  if (type) filter.type = type;
  if (category) filter.category = category;
  if (zone) filter.zone = zone;
  if (status) filter.status = status;

  if (q) {
    const terms = q
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 5)
      .map((term) => new RegExp(escapeRegex(term), 'i'));

    if (terms.length > 0) {
      filter.$and = terms.map((regex) => ({
        $or: [{ title: regex }, { description: regex }, { locationDetail: regex }],
      }));
    }
  }

  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    Item.find(filter).sort({ occurredAt: -1, createdAt: -1 }).skip(skip).limit(limit).lean(),
    Item.countDocuments(filter),
  ]);

  res.status(200).json({
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
}

export async function getItemStats(req, res) {
  const [openLost, openFound, claimed, returned, total, pendingClaims] = await Promise.all([
    Item.countDocuments({ type: 'lost', status: 'OPEN' }),
    Item.countDocuments({ type: 'found', status: 'OPEN' }),
    Item.countDocuments({ status: 'CLAIMED' }),
    Item.countDocuments({ status: 'RETURNED' }),
    Item.countDocuments({}),
    Claim.countDocuments({ status: 'PENDING' }),
  ]);

  res.status(200).json({
    openLost,
    openFound,
    claimed,
    returned,
    total,
    pendingClaims,
  });
}

export async function getItemById(req, res) {
  const { id } = req.validated?.params ?? req.params;
  const item = await Item.findById(id).lean();

  if (!item) {
    throw new AppError('Item not found.', 404);
  }

  res.status(200).json({ item });
}

export async function createItem(req, res) {
  const created = await Item.create(req.validated.body);
  res.status(201).json({ item: sanitizeItem(created) });
}

export async function updateItem(req, res) {
  const { id } = req.validated?.params ?? req.params;
  const existing = await Item.findById(id).lean();

  if (!existing) {
    throw new AppError('Item not found.', 404);
  }

  if (existing.status === 'RETURNED') {
    throw new AppError('Returned items can no longer be edited.', 409);
  }

  const updated = await Item.findByIdAndUpdate(
    id,
    { $set: req.validated.body },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  res.status(200).json({ item: sanitizeItem(updated) });
}

export async function deleteItem(req, res) {
  const { id } = req.validated?.params ?? req.params;
  const deleted = await Item.findByIdAndDelete(id).lean();

  if (!deleted) {
    throw new AppError('Item not found.', 404);
  }

  await Claim.deleteMany({ itemId: id });
  res.status(200).json({ deleted: true, id });
}

export async function getItemMatches(req, res) {
  const { id } = req.validated?.params ?? req.params;
  const sourceItem = await Item.findById(id).lean();

  if (!sourceItem) {
    throw new AppError('Item not found.', 404);
  }

  const rawLimit = Number(req.query.limit);
  const limit =
    req.query.limit !== undefined &&
    String(req.query.limit).trim() !== '' &&
    Number.isFinite(rawLimit)
      ? Math.min(50, Math.max(1, Math.floor(rawLimit)))
      : 10;

  const rawMinScore = Number(req.query.minScore);
  const minScore =
    req.query.minScore !== undefined &&
    String(req.query.minScore).trim() !== '' &&
    Number.isFinite(rawMinScore)
      ? Math.min(100, Math.max(0, rawMinScore))
      : 1;

  const oppositeType = sourceItem.type === 'lost' ? 'found' : 'lost';
  const candidates = await Item.find({
    _id: { $ne: sourceItem._id },
    type: oppositeType,
    category: sourceItem.category,
    status: 'OPEN',
  }).lean();

  const matches = rankMatches(sourceItem, candidates, { minScore, limit });
  res.status(200).json({ item: sourceItem, matches });
}

export async function markItemReturned(req, res) {
  const { id } = req.validated?.params ?? req.params;

  const updated = await Item.findOneAndUpdate(
    { _id: id, status: 'CLAIMED' },
    { $set: { status: 'RETURNED', returnedAt: new Date() } },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  if (!updated) {
    const existing = await Item.findById(id).lean();
    if (!existing) {
      throw new AppError('Item not found.', 404);
    }
    throw new AppError(
      `Only CLAIMED items can be marked as RETURNED (current status: ${existing.status}).`,
      409
    );
  }

  res.status(200).json({ item: sanitizeItem(updated) });
}
