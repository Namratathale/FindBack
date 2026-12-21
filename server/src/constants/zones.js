export const ZONES = [
  { id: 'main-gate', label: 'Main Gate' },
  { id: 'lobby', label: 'Lobby' },
  { id: 'library', label: 'Library' },
  { id: 'cafeteria', label: 'Cafeteria' },
  { id: 'lab-block', label: 'Lab Block' },
  { id: 'auditorium', label: 'Auditorium' },
  { id: 'parking', label: 'Parking' },
  { id: 'annex-gate', label: 'Annex Gate' },
  { id: 'annex-office', label: 'Annex Office' },
];

export const ZONE_IDS = ZONES.map((zone) => zone.id);

// Undirected adjacency list; annex zones are intentionally disconnected
// from the main campus so unreachable-zone paths can be tested.
export const ZONE_GRAPH = {
  'main-gate': ['lobby', 'parking'],
  lobby: ['main-gate', 'library', 'cafeteria'],
  library: ['lobby', 'lab-block'],
  cafeteria: ['lobby', 'auditorium'],
  'lab-block': ['library', 'auditorium'],
  auditorium: ['cafeteria', 'lab-block'],
  parking: ['main-gate'],
  'annex-gate': ['annex-office'],
  'annex-office': ['annex-gate'],
};
