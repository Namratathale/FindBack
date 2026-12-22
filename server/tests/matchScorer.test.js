import { describe, it, expect } from 'vitest';
import { scoreMatch, rankMatches } from '../src/services/matchScorer.js';

describe('scoreMatch', () => {
  it('returns a high score with full breakdown for closely matching items', () => {
    const lost = {
      type: 'lost',
      category: 'wallet',
      color: 'black',
      zone: 'library',
      occurredAt: '2026-12-20T10:00:00Z',
      title: 'Black leather bifold wallet',
      description: '',
    };
    const found = {
      type: 'found',
      category: 'wallet',
      color: 'Black',
      zone: 'library',
      occurredAt: '2026-12-20T12:00:00Z',
      title: 'Black leather wallet',
      description: '',
    };

    const result = scoreMatch(lost, found);

    expect(result.score).toBe(95);
    expect(result.breakdown).toEqual({
      color: 30,
      zone: 30,
      time: 20,
      keywords: 15,
    });
    expect(result.zoneHops).toBe(0);
    expect(result.zonePath).toEqual(['library']);
    expect(result.reasons.length).toBeGreaterThan(0);
  });

  it('returns 0 immediately when categories differ', () => {
    const result = scoreMatch(
      { type: 'lost', category: 'wallet', color: 'black', zone: 'library' },
      { type: 'found', category: 'keys', color: 'black', zone: 'library' }
    );

    expect(result.score).toBe(0);
    expect(result.breakdown).toEqual({ color: 0, zone: 0, time: 0, keywords: 0 });
    expect(result.reasons).toEqual(['Different category']);
  });

  it('returns 0 immediately when both items share the same type', () => {
    const result = scoreMatch(
      { type: 'lost', category: 'wallet', color: 'black', zone: 'library' },
      { type: 'lost', category: 'wallet', color: 'black', zone: 'library' }
    );

    expect(result.score).toBe(0);
    expect(result.reasons).toEqual(['Same item type']);
  });

  it('awards 22 for same color family and 0 for mismatch or empty colors', () => {
    const family = scoreMatch(
      { category: 'bag', color: 'navy' },
      { category: 'bag', color: 'blue' }
    );
    const mismatch = scoreMatch(
      { category: 'bag', color: 'black' },
      { category: 'bag', color: 'red' }
    );
    const empty = scoreMatch(
      { category: 'bag', color: '' },
      { category: 'bag', color: '' }
    );

    expect(family.breakdown.color).toBe(22);
    expect(mismatch.breakdown.color).toBe(0);
    expect(empty.breakdown.color).toBe(0);
  });

  it('does not treat two different unknown colors as the same family', () => {
    const result = scoreMatch(
      { category: 'bag', color: 'polka' },
      { category: 'bag', color: 'stripe' }
    );

    expect(result.breakdown.color).toBe(0);
  });

  it('scores zone hops across 0, 1, 2, 3, and unreachable zones', () => {
    const base = { category: 'keys', zone: 'library' };

    expect(scoreMatch(base, { category: 'keys', zone: 'library' }).breakdown.zone).toBe(30);
    expect(scoreMatch(base, { category: 'keys', zone: 'lobby' }).breakdown.zone).toBe(22);
    expect(scoreMatch(base, { category: 'keys', zone: 'main-gate' }).breakdown.zone).toBe(14);
    expect(scoreMatch(base, { category: 'keys', zone: 'parking' }).breakdown.zone).toBe(6);

    const unreachable = scoreMatch(base, { category: 'keys', zone: 'annex-office' });
    expect(unreachable.breakdown.zone).toBe(0);
    expect(unreachable.zoneHops).toBeNull();
    expect(unreachable.zonePath).toEqual([]);
  });

  it('scores time proximity buckets and ignores null, empty, or invalid dates', () => {
    const base = { category: 'bottle', occurredAt: '2026-12-20T12:00:00Z' };

    expect(scoreMatch(base, { category: 'bottle', occurredAt: '2026-12-20T18:00:00Z' }).breakdown.time).toBe(20);
    expect(scoreMatch(base, { category: 'bottle', occurredAt: '2026-12-21T12:00:00Z' }).breakdown.time).toBe(15);
    expect(scoreMatch(base, { category: 'bottle', occurredAt: '2026-12-23T12:00:00Z' }).breakdown.time).toBe(10);
    expect(scoreMatch(base, { category: 'bottle', occurredAt: '2026-12-27T12:00:00Z' }).breakdown.time).toBe(4);
    expect(scoreMatch(base, { category: 'bottle', occurredAt: '2026-12-28T12:00:00Z' }).breakdown.time).toBe(0);
    expect(scoreMatch(base, { category: 'bottle', occurredAt: null }).breakdown.time).toBe(0);
    expect(scoreMatch(base, { category: 'bottle', occurredAt: '' }).breakdown.time).toBe(0);
    expect(scoreMatch(base, { category: 'bottle', occurredAt: 'not-a-date' }).breakdown.time).toBe(0);
  });

  it('ignores stop words and punctuation during keyword overlap', () => {
    const full = scoreMatch(
      { category: 'wallet', title: 'The lost wallet, in a bag!', description: 'was near the' },
      { category: 'wallet', title: 'Found wallet in bag.', description: '' }
    );
    const none = scoreMatch(
      { category: 'wallet', title: 'The lost item for my', description: '' },
      { category: 'wallet', title: 'Found near the', description: '' }
    );

    expect(full.breakdown.keywords).toBe(20);
    expect(none.breakdown.keywords).toBe(0);
  });
});

describe('rankMatches', () => {
  it('excludes self and 0-score items, sorts by score, and breaks ties by fewer hops', () => {
    const source = {
      _id: '1',
      type: 'lost',
      category: 'wallet',
      color: 'black',
      zone: 'library',
      occurredAt: '2026-12-20T10:00:00Z',
      title: 'leather wallet',
    };

    const candidates = [
      { ...source, type: 'found' }, // same _id -> excluded
      { _id: '2', type: 'found', category: 'keys', color: 'black', zone: 'library', occurredAt: '2026-12-20T10:00:00Z', title: 'leather wallet' }, // score 0
      { _id: 'tieFar', type: 'found', category: 'wallet', color: 'black', zone: 'main-gate', occurredAt: '2026-12-20T12:00:00Z', title: 'zip' }, // 30 + 14 + 20 = 64 (2 hops)
      { _id: 'best', type: 'found', category: 'wallet', color: 'black', zone: 'library', occurredAt: '2026-12-20T12:00:00Z', title: 'leather wallet' }, // 30 + 30 + 20 + 20 = 100
      { _id: 'tieNear', type: 'found', category: 'wallet', color: 'charcoal', zone: 'lobby', occurredAt: '2026-12-20T12:00:00Z', title: 'zip' }, // 22 + 22 + 20 = 64 (1 hop)
    ];

    const ranked = rankMatches(source, candidates);

    expect(ranked.map((entry) => entry.item._id)).toEqual(['best', 'tieNear', 'tieFar']);
    expect(ranked.map((entry) => entry.score)).toEqual([100, 64, 64]);
  });
});
