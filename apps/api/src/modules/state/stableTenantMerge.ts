/**
 * POST /api/db/sync merges one hotel's arrays back into the shared (all-hotels) arrays. It used to rebuild every
 * tenant array as `[...otherHotelsItems, ...thisHotelsItems]`, which moves the syncing hotel's records to the end
 * whenever another hotel synced after it. In MySQL storage every moved record is a `sort_order` UPDATE, so one sync
 * rewrote the position of every booking, check-in, invoice … of that hotel (the slow `UPDATE … SET sort_order = CASE`).
 *
 * This merge keeps the places instead: records of other hotels stay where they are, the hotel's records that still
 * exist stay in their slots, new ones go next to their neighbour in the client's order, removed ones are dropped.
 * What the hotel reads back (its own records, in the client's order) and what other hotels read are exactly as
 * before; only the interleaving of different hotels' records in the shared array differs, which no hotel sees.
 *
 * Returns null whenever that cannot be guaranteed (the client reordered its records, an id is missing or repeated);
 * the caller then uses the previous `[...others, ...own]`. STATE_SYNC_STABLE_MERGE=0 switches it off.
 */
type AnyRec = Record<string, any>;

function idOf(item: AnyRec): string | null {
  const id = item?.id;
  return typeof id === 'string' || typeof id === 'number' ? String(id) : null;
}

export function mergeOwnItemsInPlace(prevArr: any[], isOwnPrev: (item: AnyRec) => boolean, ownNew: AnyRec[]): any[] | null {
  if (process.env.STATE_SYNC_STABLE_MERGE === '0') return null;
  const slotById = new Map<string, number>();
  let others = 0;
  for (let i = 0; i < prevArr.length; i++) {
    const item = prevArr[i];
    if (!item) continue;
    if (!isOwnPrev(item)) {
      others++;
      continue;
    }
    const id = idOf(item);
    if (id === null || slotById.has(id)) return null;
    slotById.set(id, i);
  }
  const replacement = new Map<number, AnyRec>();
  const insertBefore = new Map<number, AnyRec[]>();
  const seen = new Set<string>();
  let pending: AnyRec[] = [];
  let lastSlot = -1;
  for (const item of ownNew) {
    const id = item ? idOf(item) : null;
    if (id === null || seen.has(id)) return null;
    seen.add(id);
    const slot = slotById.get(id);
    if (slot === undefined) {
      pending.push(item);
      continue;
    }
    if (slot <= lastSlot) return null; // the client changed the order of its records
    lastSlot = slot;
    if (pending.length) insertBefore.set(slot, pending);
    pending = [];
    replacement.set(slot, item);
  }
  const out: any[] = [];
  for (let i = 0; i < prevArr.length; i++) {
    const item = prevArr[i];
    if (!item) continue;
    if (!isOwnPrev(item)) {
      out.push(item);
      continue;
    }
    const next = replacement.get(i);
    if (!next) continue; // removed by the client
    const before = insertBefore.get(i);
    if (before) out.push(...before);
    out.push(next);
  }
  out.push(...pending);
  return out.length === others + ownNew.length ? out : null;
}
