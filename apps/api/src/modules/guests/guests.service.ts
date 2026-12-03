import { randomUUID } from 'node:crypto';
import { mobileKey, isValidIndianMobile, validateIdProofNumber, type Guest, type GuestInput, type WriteResult } from '@directstay/shared';
import { HttpError } from '../../middleware/error.middleware';
import { offsetMeta, offsetWindow } from '../../utils/pagination';
import { normalizeSearch, resolveSort } from '../../utils/search';
import { GUEST_SORT_FIELDS } from './guests.schema';
import type { EventHub } from '../../realtime/events';
import type { GuestsRepository } from './guests.repository';

const MAX_IMAGE_CHARS = 3_000_000; // ~2.2 MB base64; photos are compressed in the browser first

/** Business rules for guest profiles. No HTTP, no MongoDB here — easy to test and to reuse. */
export function createGuestsService(repo: GuestsRepository, events: Pick<EventHub, 'publish'>) {
  function validate(input: GuestInput): void {
    const problems: string[] = [];
    if (!String(input.name || '').trim()) problems.push('Name is required.');
    if (!isValidIndianMobile(input.mobile) && String(input.nationality || 'Indian').toLowerCase() === 'indian') {
      problems.push('Enter a valid 10-digit mobile number.');
    }
    if (input.idNumber && input.idType && input.idType !== 'Other') {
      const res = validateIdProofNumber(input.idType, input.idNumber);
      if (!res.valid) problems.push(res.error || 'Invalid ID number.');
    }
    for (const key of ['idProofFileData', 'idProofBackFileData'] as const) {
      if (input[key] && String(input[key]).length > MAX_IMAGE_CHARS) problems.push('ID photo is too large; please retake it.');
    }
    if (problems.length) throw new HttpError(400, 'validation_failed', problems.join(' '), { problems });
  }

  function changed(hotelId: string, guest: Guest): WriteResult<Guest> {
    events.publish(hotelId, ['guests']);
    return { success: true, data: guest, changes: { guests: { upserted: [guest] } } };
  }

  return {
    /** Paged, searchable, sortable list (default 25 per page, ID photos left out). */
    async listPage(hotelId: string, query: { page: number; limit: number; q?: string; sort?: string; order?: 'asc' | 'desc' }) {
      const sort = resolveSort(query, GUEST_SORT_FIELDS, { field: 'name', order: 'asc' });
      const { skip, limit } = offsetWindow(query.page, query.limit);
      const { rows, total } = await repo.page(hotelId, { skip, limit, q: normalizeSearch(query.q), sort: sort.mongo });
      return { data: rows, pagination: offsetMeta(query.page, query.limit, total) };
    },

    async get(hotelId: string, id: string): Promise<Guest> {
      const g = await repo.get(hotelId, id);
      if (!g) throw new HttpError(404, 'guest_not_found', 'Guest not found.');
      return g;
    },

    async create(hotelId: string, input: GuestInput): Promise<WriteResult<Guest>> {
      validate(input);
      // One profile per mobile number in a hotel: reuse it instead of creating a duplicate
      const existing = await repo.findByMobileKey(hotelId, mobileKey(input.mobile));
      const now = new Date().toISOString();
      const guest: Guest = existing
        ? { ...existing, ...stripEmpty(input), id: existing.id, hotelId, updatedAt: now }
        : { ...stripEmpty(input), id: input.id || `gst_${randomUUID()}`, hotelId, name: input.name.trim(), mobile: input.mobile, createdAt: now, updatedAt: now };
      return changed(hotelId, await repo.save(guest));
    },

    async update(hotelId: string, id: string, input: Partial<GuestInput>): Promise<WriteResult<Guest>> {
      const current = await repo.get(hotelId, id);
      if (!current) throw new HttpError(404, 'guest_not_found', 'Guest not found.');
      const next = { ...current, ...stripEmpty(input), id, hotelId, updatedAt: new Date().toISOString() };
      validate(next);
      return changed(hotelId, await repo.save(next));
    },

    async remove(hotelId: string, id: string): Promise<WriteResult<{ id: string }>> {
      const ok = await repo.softDelete(hotelId, id);
      if (!ok) throw new HttpError(404, 'guest_not_found', 'Guest not found.');
      events.publish(hotelId, ['guests']);
      return { success: true, data: { id }, changes: { guests: { deletedIds: [id] } } };
    },
  };
}

/** Do not overwrite stored values with empty strings / undefined coming from a partially filled form. */
function stripEmpty<T extends Record<string, any>>(obj: T): T {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null || (typeof v === 'string' && v.trim() === '')) continue;
    out[k] = typeof v === 'string' ? v.trim() : v;
  }
  return out as T;
}

export type GuestsService = ReturnType<typeof createGuestsService>;
