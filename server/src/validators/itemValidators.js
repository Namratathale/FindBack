import { z } from 'zod';
import {
  CATEGORIES,
  ITEM_TYPES,
  ITEM_STATUSES,
} from '../constants/categories.js';
import { ZONE_IDS } from '../constants/zones.js';

export const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format.');

export const idParamSchema = z.object({
  id: objectIdSchema,
});

const occurredAtSchema = z.preprocess(
  (value) => (typeof value === 'string' ? value.trim() : value),
  z
    .union([
      z.date().refine((d) => !Number.isNaN(d.getTime()), 'Invalid date.'),
      z
        .string()
        .min(1, 'occurredAt is required.')
        .refine(
          (value) => !Number.isNaN(Date.parse(value)),
          'Invalid date format.'
        ),
    ])
    .transform((value) => (value instanceof Date ? value : new Date(value)))
);

const normalizedColorSchema = z
  .string()
  .max(40)
  .transform((value) => value.trim().toLowerCase());

function optionalFilter(schema) {
  return z.preprocess(
    (value) =>
      typeof value === 'string' && value.trim() === '' ? undefined : value,
    schema.optional()
  );
}

export const createItemSchema = z.object({
  type: z.enum(ITEM_TYPES),
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).default(''),
  category: z.enum(CATEGORIES),
  color: normalizedColorSchema.default(''),
  zone: z.enum(ZONE_IDS),
  locationDetail: z.string().trim().max(150).default(''),
  occurredAt: occurredAtSchema,
  reporterName: z.string().trim().min(2).max(80),
  reporterContact: z.string().trim().min(3).max(120),
});

export const updateItemSchema = z
  .object({
    title: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(1000).optional(),
    category: z.enum(CATEGORIES).optional(),
    color: normalizedColorSchema.optional(),
    zone: z.enum(ZONE_IDS).optional(),
    locationDetail: z.string().trim().max(150).optional(),
    occurredAt: occurredAtSchema.optional(),
    reporterName: z.string().trim().min(2).max(80).optional(),
    reporterContact: z.string().trim().min(3).max(120).optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    'At least one editable field is required.'
  );

export const itemQuerySchema = z.object({
  type: optionalFilter(z.enum(ITEM_TYPES)),
  category: optionalFilter(z.enum(CATEGORIES)),
  zone: optionalFilter(z.enum(ZONE_IDS)),
  status: optionalFilter(z.enum(ITEM_STATUSES)),
  q: optionalFilter(z.string().trim().max(100)),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
