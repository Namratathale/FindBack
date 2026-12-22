import mongoose from 'mongoose';
import { CLAIM_STATUSES } from '../constants/categories.js';

const claimSchema = new mongoose.Schema(
  {
    itemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: true,
    },
    claimantName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    claimantContact: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
      select: false,
    },
    proofMessage: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 1000,
    },
    status: {
      type: String,
      enum: CLAIM_STATUSES,
      default: 'PENDING',
    },
    resolutionNote: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Supports fetching claims for an item sorted newest first.
claimSchema.index({ itemId: 1, createdAt: -1 });

// Enforces at most one APPROVED claim per item at the database level,
// preventing duplicate approvals from concurrent requests.
claimSchema.index(
  { itemId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'APPROVED' },
    name: 'unique_approved_claim_per_item',
  }
);

export const Claim = mongoose.model('Claim', claimSchema);
