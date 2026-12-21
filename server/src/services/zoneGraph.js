import { ZONE_GRAPH } from '../constants/zones.js';

function normalizeZone(zone) {
  return String(zone ?? '').trim().toLowerCase();
}

export function findZoneDistance(fromZone, toZone, graph = ZONE_GRAPH) {
  const start = normalizeZone(fromZone);
  const target = normalizeZone(toZone);

  if (!Object.hasOwn(graph, start) || !Object.hasOwn(graph, target)) {
    return { hops: null, path: [] };
  }

  if (start === target) {
    return { hops: 0, path: [start] };
  }

  const queue = [start];
  let head = 0;
  const visited = new Set([start]);
  const parent = new Map();

  while (head < queue.length) {
    const current = queue[head];
    head += 1;

    const neighbors = graph[current] || [];
    for (const neighbor of neighbors) {
      if (visited.has(neighbor) || !Object.hasOwn(graph, neighbor)) {
        continue;
      }

      visited.add(neighbor);
      parent.set(neighbor, current);

      if (neighbor === target) {
        const path = [neighbor];
        let step = current;
        while (step !== undefined) {
          path.push(step);
          step = parent.get(step);
        }
        path.reverse();
        return { hops: path.length - 1, path };
      }

      queue.push(neighbor);
    }
  }

  return { hops: null, path: [] };
}
