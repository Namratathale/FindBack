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

  it('returns null hops for null, undefined, empty, or whitespace inputs', () => {
    expect(findZoneDistance(null, 'library')).toEqual({ hops: null, path: [] });
    expect(findZoneDistance('library', undefined)).toEqual({
      hops: null,
      path: [],
    });
    expect(findZoneDistance('', 'library')).toEqual({ hops: null, path: [] });
    expect(findZoneDistance('   ', 'library')).toEqual({
      hops: null,
      path: [],
    });
  });

  it('rejects the same unknown zone as both endpoints', () => {
    expect(findZoneDistance('rooftop', 'rooftop')).toEqual({
      hops: null,
      path: [],
    });
  });

  it('ignores inherited object properties', () => {
    expect(findZoneDistance('toString', 'library')).toEqual({
      hops: null,
      path: [],
    });
    expect(findZoneDistance('constructor', 'constructor')).toEqual({
      hops: null,
      path: [],
    });
    expect(findZoneDistance('__proto__', 'library')).toEqual({
      hops: null,
      path: [],
    });
  });

  it('skips ghost neighbors missing as graph keys', () => {
    const graph = { a: ['missing'], b: [] };
    expect(findZoneDistance('a', 'b', graph)).toEqual({
      hops: null,
      path: [],
    });
  });

  it('terminates cleanly on cyclic graphs when target is unreachable', () => {
    const graph = { a: ['b'], b: ['a'], c: [] };
    expect(findZoneDistance('a', 'c', graph)).toEqual({
      hops: null,
      path: [],
    });
  });

  it('follows outgoing edges only on a directed graph', () => {
    const graph = { a: ['b'], b: [] };
    expect(findZoneDistance('a', 'b', graph)).toEqual({
      hops: 1,
      path: ['a', 'b'],
    });
    expect(findZoneDistance('b', 'a', graph)).toEqual({
      hops: null,
      path: [],
    });
  });

  it('finds the shorter path even when the longer path is listed first', () => {
    const graph = {
      a: ['c', 'b'],
      c: ['e'],
      e: ['d'],
      b: ['d'],
      d: [],
    };
    expect(findZoneDistance('a', 'd', graph)).toEqual({
      hops: 2,
      path: ['a', 'b', 'd'],
    });
  });
});
