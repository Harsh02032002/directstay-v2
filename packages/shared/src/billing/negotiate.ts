/**
 * Checkout negotiation: the guest agrees to pay a final amount (e.g. ₹4,500
 * instead of ₹5,000). Find the discount that makes the bill's grand total
 * equal that amount, so GST is recalculated on the discounted value.
 *
 * `totalWith(discount)` must return the bill grand total for that discount
 * and fall as the discount rises. Returns 0 when the agreed amount is not
 * below the full bill, or null when the amount is not usable.
 */
export function solveDiscountForTotal(totalWith: (discount: number) => number, agreed: number): number | null {
  const r2 = (v: number) => Math.round(v * 100) / 100;
  const want = r2(Number(agreed) || 0);
  if (!(want > 0)) return null;
  const full = r2(totalWith(0));
  if (want >= full) return 0;
  let lo = 0;
  let hi = full;
  for (let i = 0; i < 50; i += 1) {
    const mid = (lo + hi) / 2;
    if (totalWith(mid) > want) lo = mid;
    else hi = mid;
  }
  // GST rounding can skip a paisa, so the exact figure is not always
  // reachable. Pick the closest total that does not exceed the agreed amount.
  const base = r2(hi);
  let best = base;
  let bestGap = Number.POSITIVE_INFINITY;
  for (let k = -15; k <= 15; k += 1) {
    const cand = r2(base + k / 100);
    if (cand < 0) continue;
    const tot = r2(totalWith(cand));
    if (tot > want) continue;
    const gap = want - tot;
    if (gap < bestGap - 1e-9 || (Math.abs(gap - bestGap) < 1e-9 && cand < best)) {
      best = cand;
      bestGap = gap;
    }
  }
  return best;
}
