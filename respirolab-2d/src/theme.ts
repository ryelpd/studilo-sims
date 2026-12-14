/* ============================================================================
 * Shared colours for particles, tissue and UI accents.
 * ========================================================================== */

export const PARTICLES = {
  o2: { color: '#0284c7', label: 'O₂', name: 'Oksigen' },
  co2: { color: '#64748b', label: 'CO₂', name: 'Karbon dioksida' },
  co: { color: '#9333ea', label: 'CO', name: 'Karbon monoksida' },
  tar: { color: '#78350f', label: 'Tar', name: 'Tar (residu asap rokok)' },
  hb: { color: '#dc2626', label: 'Hb', name: 'Hemoglobin (sel darah merah)' },
  dust: { color: '#a8a29e', label: 'Debu', name: 'Debu / partikel PM₂.₅' },
} as const;

export const TISSUE = {
  lung: '#f9a8b8',
  lungDeep: '#f472b6',
  lungLine: '#be185d',
  airway: '#fde2e4',
  cartilage: '#fef3c7',
  cartilageLine: '#b45309',
  muscle: '#e11d48',
  diaphragm: '#fb7185',
  rib: '#f8fafc',
  ribLine: '#64748b',
  skin: '#fcd9bd',
  skinLine: '#c2410c',
  arterial: '#dc2626',
  venous: '#2563eb',
  pleura: '#a78bfa',
  ink: '#0f172a',
} as const;

export const ACCENT = '#0ea5e9';
