/**
 * Clean up room category labels for display/grouping without collapsing distinct user categories.
 * Only normalizes common typos ("delux" → "Deluxe", "super dilux" → "Super Deluxe", "familyroom" → "Family Room")
 * and redundant whitespace, while preserving distinct names like "Super Deluxe", "Executive Suite",
 * "Family Suite", and uppercase acronyms like "AC Deluxe" or "VIP Suite".
 */
export const normalizeCategory = (cat?: string): string => {
  if (!cat) return 'Standard';
  const trimmed = cat.trim().replace(/\s+/g, ' ');
  if (!trimmed) return 'Standard';
  const lower = trimmed.toLowerCase();
  if (lower === 'delux' || lower === 'deluxe') return 'Deluxe';
  if (lower === 'super dilux' || lower === 'super delux' || lower === 'super deluxe') return 'Super Deluxe';
  if (lower === 'familyroom') return 'Family Room';
  if (trimmed === lower) {
    return trimmed
      .split(' ')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }
  return trimmed;
};
