/** Room category names as the app shows them ("delux" → "Deluxe", "family suite" → "Family Room", else Title Case). One copy for every screen. */
export const normalizeCategory = (cat?: string): string => {
  if (!cat) return 'Standard';
  const trimmed = cat.trim();
  const lower = trimmed.toLowerCase();
  if (lower === 'delux' || lower === 'deluxe' || lower === 'super dilux' || lower === 'super deluxe') return 'Deluxe';
  if (lower === 'premium standard' || lower === 'premium standard room') return 'Premium Standard';
  if (lower === 'executive' || lower === 'executive room' || lower === 'executive suite') return 'Executive';
  if (lower === 'standard' || lower === 'standard room') return 'Standard';
  if (lower === 'family' || lower === 'family room' || lower === 'family suite' || lower === 'familyroom') return 'Family Room';
  return trimmed
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
};
