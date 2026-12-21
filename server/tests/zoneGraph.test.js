import { describe, it, expect } from 'vitest';
import { findZoneDistance } from '../src/services/zoneGraph.js';

describe('findZoneDistance', () => {
  it('returns 0 hops for the same zone', () => {
    expect(findZoneDistance('library', 'library')).toEqual({
      hops: 0,
      path: ['library'],
    });
  });

  it('returns 1 hop for neighboring zones', () => {
    expect(findZoneDistance('lobby', 'library')).toEqual({
      hops: 1,
      path: ['lobby', 'library'],
    });
  });

  it('returns 2 hops for a zone two corridors away', () => {
    expect(findZoneDistance('main-gate', 'library')).toEqual({
      hops: 2,
      path: ['main-gate', 'lobby', 'library'],
    });
  });

  it('normalizes uppercase and surrounding spaces', () => {
    expect(findZoneDistance(' Lobby ', 'LIBRARY')).toEqual({
      hops: 1,
      path: ['lobby', 'library'],
    });
  });

  it('returns null hops and empty path for an unknown zone', () => {
    expect(findZoneDistance('rooftop', 'library')).toEqual({
      hops: null,
      path: [],
    });
    expect(findZoneDistance('library', 'mystery')).toEqual({
      hops: null,
      path: [],
    });
  });

  it('returns null hops and empty path for an unreachable zone', () => {
    expect(findZoneDistance('library', 'annex-office')).toEqual({
      hops: null,
      path: [],
    });
  });
});
