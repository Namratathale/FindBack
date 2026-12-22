import { getColorFamily, normalizeColor } from '../constants/colorAliases.js';
import { findZoneDistance } from './zoneGraph.js';

export const SCORE_WEIGHTS = {
  colorExact: 30,
  colorFamily: 22,
  zone: 30,
  time: 20,
  keywords: 20,
};

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'was',
  'were',
  'near',
  'from',
  'that',
  'this',
  'have',
  'has',
  'lost',
  'found',
  'item',
  'my',
  'in',
  'on',
  'at',
  'of',
  'to',
  'is',
  'are',
  'an',
  'it',
]);

function normalizeText(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

function parseTimestamp(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  if (!(value instanceof Date) && typeof value !== 'string' && typeof value !== 'number') {
    return null;
  }
  const timestamp = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(timestamp) ? timestamp : null;
}

function tokenize(item) {
  const combined = `${item?.title ?? ''} ${item?.description ?? ''}`
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ');

  const tokens = new Set();
  for (const word of combined.split(/\s+/)) {
    if (word.length >= 2 && !STOP_WORDS.has(word)) {
      tokens.add(word);
    }
  }
  return tokens;
}

function scoreZone(zoneA, zoneB, graph) {
  const { hops, path } = findZoneDistance(zoneA, zoneB, graph);

  if (hops === null) {
    return { points: 0, hops: null, path: [], reason: null };
  }
  if (hops === 0) {
    return { points: 30, hops, path, reason: `Same zone (${path[0]})` };
  }
  if (hops === 1) {
    return { points: 22, hops, path, reason: `1 zone away (${path.join(' -> ')})` };
  }
  if (hops === 2) {
    return { points: 14, hops, path, reason: `2 zones away (${path.join(' -> ')})` };
  }
  if (hops === 3) {
    return { points: 6, hops, path, reason: `3 zones away (${path.join(' -> ')})` };
  }
  return { points: 0, hops, path, reason: null };
}

function scoreTime(dateA, dateB) {
  const tsA = parseTimestamp(dateA);
  const tsB = parseTimestamp(dateB);

  if (tsA === null || tsB === null) {
    return { points: 0, reason: null };
  }

  const diffHours = Math.abs(tsA - tsB) / 3_600_000;

  if (diffHours <= 6) {
    return { points: 20, reason: 'Within 6 hours' };
  }
  if (diffHours <= 24) {
    return { points: 15, reason: 'Within 24 hours' };
  }
  if (diffHours <= 72) {
    return { points: 10, reason: 'Within 3 days' };
  }
  if (diffHours <= 168) {
    return { points: 4, reason: 'Within 7 days' };
  }
  return { points: 0, reason: null };
}

function zeroResult(reason) {
  return {
    score: 0,
    breakdown: {
      color: 0,
      zone: 0,
      time: 0,
      keywords: 0,
    },
    zoneHops: null,
    zonePath: [],
    reasons: [reason],
  };
}

export function scoreMatch(sourceItem, candidateItem, options = {}) {
  const catA = normalizeText(sourceItem?.category);
  const catB = normalizeText(candidateItem?.category);

  if (!catA || !catB || catA !== catB) {
    return zeroResult('Different category');
  }

  const typeA = normalizeText(sourceItem?.type);
  const typeB = normalizeText(candidateItem?.type);

  if (typeA && typeB && typeA === typeB) {
    return zeroResult('Same item type');
  }

  const reasons = [];

  // Color
  let colorPoints = 0;
  const colorA = normalizeColor(sourceItem?.color);
  const colorB = normalizeColor(candidateItem?.color);

  if (colorA && colorB) {
    if (colorA === colorB) {
      colorPoints = SCORE_WEIGHTS.colorExact;
      reasons.push(`Exact color (${colorA})`);
    } else {
      const familyA = getColorFamily(colorA);
      const familyB = getColorFamily(colorB);
      if (familyA && familyA === familyB) {
        colorPoints = SCORE_WEIGHTS.colorFamily;
        reasons.push(`Similar color family (${familyA})`);
      }
    }
  }

  // Zone
  const zoneResult = scoreZone(sourceItem?.zone, candidateItem?.zone, options.graph);
  if (zoneResult.reason) {
    reasons.push(zoneResult.reason);
  }

  // Time (canonical date field: occurredAt)
  const timeResult = scoreTime(sourceItem?.occurredAt, candidateItem?.occurredAt);
  if (timeResult.reason) {
    reasons.push(timeResult.reason);
  }

  // Keywords (Jaccard similarity over title + description)
  const tokensA = tokenize(sourceItem);
  const tokensB = tokenize(candidateItem);
  let keywordPoints = 0;

  if (tokensA.size > 0 && tokensB.size > 0) {
    const shared = [];
    for (const token of tokensA) {
      if (tokensB.has(token)) {
        shared.push(token);
      }
    }
    const unionSize = tokensA.size + tokensB.size - shared.length;
    const similarity = shared.length / unionSize;
    keywordPoints = Math.round(similarity * SCORE_WEIGHTS.keywords);

    if (shared.length > 0) {
      reasons.push(`Shared keywords: ${shared.join(', ')}`);
    }
  }

  const score = colorPoints + zoneResult.points + timeResult.points + keywordPoints;

  return {
    score,
    breakdown: {
      color: colorPoints,
      zone: zoneResult.points,
      time: timeResult.points,
      keywords: keywordPoints,
    },
    zoneHops: zoneResult.hops,
    zonePath: zoneResult.path,
    reasons,
  };
}

function getItemId(item) {
  const id = item?._id ?? item?.id;
  return id === null || id === undefined ? null : String(id);
}

export function rankMatches(sourceItem, candidates = [], options = {}) {
  const { minScore = 1, limit = 10, graph } = options;
  const sourceId = getItemId(sourceItem);

  const ranked = [];
  for (const candidate of candidates) {
    const candidateId = getItemId(candidate);
    if (sourceId !== null && candidateId !== null && sourceId === candidateId) {
      continue;
    }

    const match = scoreMatch(sourceItem, candidate, { graph });
    if (match.score >= minScore) {
      ranked.push({ item: candidate, ...match });
    }
  }

  ranked.sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    const hopsA = a.zoneHops === null ? Infinity : a.zoneHops;
    const hopsB = b.zoneHops === null ? Infinity : b.zoneHops;
    return hopsA - hopsB;
  });

  return ranked.slice(0, limit);
}
