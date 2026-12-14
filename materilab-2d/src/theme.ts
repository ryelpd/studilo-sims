/* ============================================================================
 * Shared colours. Atom colours follow the CPK convention used in school books
 * (H white, C black/grey, O red, N blue, Na violet, Cl green, Fe orange-brown,
 * Cu copper, S yellow).
 * ========================================================================== */

export const INK = '#0f172a';
export const ACCENT = '#0d9488';

/** Classification colours (badges, chips, table). */
export const KIND_COLOR = {
  unsur: '#2563eb',
  senyawa: '#dc2626',
  campuran: '#7c3aed',
  homogen: '#0891b2',
  heterogen: '#d97706',
  koloid: '#db2777',
} as const;

export const STATUS = {
  good: '#16a34a',
  warn: '#d97706',
  bad: '#dc2626',
} as const;
