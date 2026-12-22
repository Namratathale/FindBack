import { describe, it, expect, vi } from 'vitest';
import {
  createItemSchema,
  updateItemSchema,
  itemQuerySchema,
  objectIdSchema,
} from '../src/validators/itemValidators.js';
import {
  createClaimSchema,
  resolveClaimSchema,
} from '../src/validators/claimValidators.js';
import { validate } from '../src/middleware/validate.js';
import { AppError } from '../src/utils/AppError.js';

describe('itemValidators', () => {
  it('accepts a valid item, normalizes fields, and strips protected properties', () => {
    const parsed = createItemSchema.parse({
      type: 'lost',
      title: '  Black leather wallet  ',
      category: 'wallet',
      color: '  Navy ',
      zone: 'library',
      occurredAt: '2026-12-20T10:00:00Z',
      reporterName: '  Riya  ',
      reporterContact: 'riya@example.com',
      status: 'RETURNED',
      claimedBy: '507f1f77bcf86cd799439011',
    });

    expect(parsed.title).toBe('Black leather wallet');
    expect(parsed.color).toBe('navy');
    expect(parsed.reporterName).toBe('Riya');
    expect(parsed.occurredAt).toBeInstanceOf(Date);
    expect(parsed.description).toBe('');
    expect(parsed).not.toHaveProperty('status');
    expect(parsed).not.toHaveProperty('claimedBy');
  });

  it('rejects invalid item enums, short title, invalid or null date, and missing contact', () => {
    const bad = createItemSchema.safeParse({
      type: 'stolen',
      title: 'x',
      category: 'furniture',
      zone: 'rooftop',
      occurredAt: null,
      reporterName: 'Riya',
    });

    expect(bad.success).toBe(false);
    const fields = bad.error.issues.map((issue) => issue.path[0]);
    expect(fields).toEqual(
      expect.arrayContaining([
        'type',
        'title',
        'category',
        'zone',
        'occurredAt',
        'reporterContact',
      ])
    );

    expect(
      createItemSchema.safeParse({
        type: 'found',
        title: 'Water bottle',
        category: 'bottle',
        zone: 'lobby',
        occurredAt: 'not-a-date',
        reporterName: 'Aman',
        reporterContact: 'aman@example.com',
      }).success
    ).toBe(false);
  });

  it('accepts partial updates and normalizes color', () => {
    const parsed = updateItemSchema.parse({ color: ' Silver ' });
    expect(parsed).toEqual({ color: 'silver' });
  });

  it('rejects empty updates and status-only updates', () => {
    expect(updateItemSchema.safeParse({}).success).toBe(false);
    expect(updateItemSchema.safeParse({ status: 'RETURNED' }).success).toBe(false);
  });

  it('applies query defaults, coerces numbers, and ignores blank filter strings', () => {
    expect(itemQuerySchema.parse({})).toEqual({ page: 1, limit: 20 });
    expect(
      itemQuerySchema.parse({
        zone: '',
        category: '  ',
        page: '2',
        limit: '10',
        q: 'wallet',
      })
    ).toEqual({
      zone: undefined,
      category: undefined,
      page: 2,
      limit: 10,
      q: 'wallet',
    });
  });

  it('rejects out-of-range limit and unknown zone in query', () => {
    expect(itemQuerySchema.safeParse({ limit: '100' }).success).toBe(false);
    expect(itemQuerySchema.safeParse({ zone: 'rooftop' }).success).toBe(false);
  });

  it('validates 24-character hex MongoDB ObjectIds', () => {
    expect(objectIdSchema.safeParse('507f1f77bcf86cd799439011').success).toBe(true);
    expect(objectIdSchema.safeParse('not-an-id').success).toBe(false);
    expect(objectIdSchema.safeParse('12345').success).toBe(false);
  });
});

describe('claimValidators', () => {
  it('accepts valid claim creation and resolution, rejecting weak proof or PENDING status', () => {
    const claim = createClaimSchema.parse({
      claimantName: 'Aman',
      claimantContact: 'aman@example.com',
      proofMessage: 'Blue sticker inside front pocket.',
    });
    expect(claim.claimantName).toBe('Aman');

    expect(
      createClaimSchema.safeParse({
        claimantName: 'Aman',
        claimantContact: 'aman@example.com',
        proofMessage: 'mine',
      }).success
    ).toBe(false);

    expect(resolveClaimSchema.parse({ status: 'APPROVED' })).toEqual({
      status: 'APPROVED',
      resolutionNote: '',
    });
    expect(resolveClaimSchema.safeParse({ status: 'PENDING' }).success).toBe(false);
  });
});

describe('validate middleware', () => {
  it('stores validated query on req.validated.query without mutating a read-only req.query', () => {
    const req = {};
    Object.defineProperty(req, 'query', {
      get: () => ({ page: '3', limit: '5' }),
      enumerable: true,
    });
    const next = vi.fn();

    validate(itemQuerySchema, 'query')(req, {}, next);

    expect(next).toHaveBeenCalledWith();
    expect(req.validated.query).toEqual({ page: 3, limit: 5 });
  });

  it('forwards an AppError(400) with details when validation fails', () => {
    const req = { body: { status: 'PENDING' } };
    const next = vi.fn();

    validate(resolveClaimSchema, 'body')(req, {}, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(400);
    expect(Array.isArray(err.details)).toBe(true);
    expect(err.details[0].field).toBe('status');
  });
});
