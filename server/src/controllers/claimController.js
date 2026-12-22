import { Item } from '../models/Item.js';
import { Claim } from '../models/Claim.js';
import { CLAIM_STATUSES } from '../constants/categories.js';
import { AppError } from '../utils/AppError.js';

function sanitizeClaim(doc) {
  const claim = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete claim.claimantContact;
  return claim;
}

export async function createClaim(req, res) {
  const { id: itemId } = req.validated?.params ?? req.params;
  const item = await Item.findById(itemId).lean();

  if (!item) {
    throw new AppError('Item not found.', 404);
  }

  if (item.status !== 'OPEN') {
    throw new AppError(
      `Claims can only be submitted for OPEN items (current status: ${item.status}).`,
      409
    );
  }

  const created = await Claim.create({
    itemId,
    ...req.validated.body,
  });

  res.status(201).json({ claim: sanitizeClaim(created) });
}

export async function listItemClaims(req, res) {
  const { id: itemId } = req.validated?.params ?? req.params;
  const item = await Item.findById(itemId).lean();

  if (!item) {
    throw new AppError('Item not found.', 404);
  }

  const claims = await Claim.find({ itemId }).sort({ createdAt: -1 }).lean();
  res.status(200).json({ claims });
}

export async function listAllClaims(req, res) {
  const filter = {};
  const rawStatus = req.query.status;

  if (typeof rawStatus === 'string' && rawStatus.trim() !== '') {
    const normalized = rawStatus.trim().toUpperCase();
    if (!CLAIM_STATUSES.includes(normalized)) {
      throw new AppError('Invalid claim status filter.', 400);
    }
    filter.status = normalized;
  }

  const claims = await Claim.find(filter)
    .populate('itemId', 'title type category zone status occurredAt')
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({ claims });
}

export async function resolveClaim(req, res) {
  const { id } = req.validated?.params ?? req.params;
  const { status, resolutionNote } = req.validated.body;

  if (status === 'REJECTED') {
    const rejected = await Claim.findOneAndUpdate(
      { _id: id, status: 'PENDING' },
      {
        $set: {
          status: 'REJECTED',
          resolutionNote,
          resolvedAt: new Date(),
        },
      },
      { returnDocument: 'after', runValidators: true }
    ).lean();

    if (!rejected) {
      const existing = await Claim.findById(id).lean();
      if (!existing) {
        throw new AppError('Claim not found.', 404);
      }
      throw new AppError(`Claim is already ${existing.status}.`, 409);
    }

    return res.status(200).json({ claim: sanitizeClaim(rejected) });
  }

  // APPROVED path: atomically lock the OPEN item first so concurrent approvals conflict cleanly.
  const claim = await Claim.findById(id).lean();
  if (!claim) {
    throw new AppError('Claim not found.', 404);
  }

  if (claim.status !== 'PENDING') {
    throw new AppError(`Claim is already ${claim.status}.`, 409);
  }

  const lockedItem = await Item.findOneAndUpdate(
    { _id: claim.itemId, status: 'OPEN' },
    { $set: { status: 'CLAIMED', claimedBy: claim._id } },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  if (!lockedItem) {
    const existingItem = await Item.findById(claim.itemId).lean();
    if (!existingItem) {
      throw new AppError('Associated item not found.', 404);
    }
    throw new AppError(
      `Item is already ${existingItem.status} and cannot accept another approved claim.`,
      409
    );
  }

  let approvedClaim;
  try {
    approvedClaim = await Claim.findOneAndUpdate(
      { _id: id, status: 'PENDING' },
      {
        $set: {
          status: 'APPROVED',
          resolutionNote,
          resolvedAt: new Date(),
        },
      },
      { returnDocument: 'after', runValidators: true }
    ).lean();

    if (!approvedClaim) {
      throw new AppError('Claim is no longer pending.', 409);
    }
  } catch (err) {
    // Roll back item lock so the item does not stay stuck in CLAIMED state.
    await Item.findOneAndUpdate(
      { _id: claim.itemId, claimedBy: claim._id, status: 'CLAIMED' },
      { $set: { status: 'OPEN', claimedBy: null } }
    );
    throw err;
  }

  await Claim.updateMany(
    { itemId: claim.itemId, _id: { $ne: id }, status: 'PENDING' },
    {
      $set: {
        status: 'REJECTED',
        resolutionNote: 'Another claim was approved for this item.',
        resolvedAt: new Date(),
      },
    }
  );

  return res.status(200).json({
    claim: sanitizeClaim(approvedClaim),
    item: lockedItem,
  });
}
