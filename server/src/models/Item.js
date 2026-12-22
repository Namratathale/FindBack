import mongoose from 'mongoose';
import {
  CATEGORIES,
  ITEM_TYPES,
  ITEM_STATUSES,
} from '../constants/categories.js';
import { ZONE_IDS } from '../constants/zones.js';

const itemSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ITEM_TYPES,
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    category: {
      type: String,
      enum: CATEGORIES,
      required: true,
    },
    color: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 40,
      default: '',
    },
    zone: {
      type: String,
      enum: ZONE_IDS,
      required: true,
    },
    locationDetail: {
      type: String,
      trim: true,
      maxlength: 150,
      default: '',
    },
    occurredAt: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: ITEM_STATUSES,
      default: 'OPEN',
    },
    reporterName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    reporterContact: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
      select: false,
    },
    claimedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Claim',
      default: null,
    },
    returnedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Supports candidate lookup (opposite type, same category, OPEN, newest first)
// and common browse filters.
itemSchema.index({ type: 1, category: 1, status: 1, occurredAt: -1 });
itemSchema.index({ zone: 1, status: 1 });
itemSchema.index({ title: 'text', description: 'text' });

export const Item = mongoose.model('Item', itemSchema);
