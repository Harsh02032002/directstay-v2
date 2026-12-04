import type { Collection, Db } from 'mongodb';
import type { Guest } from '@directstay/shared';
import { searchFilter } from '../../utils/search';
import { mysqlPoolFromDb, queryGuestsPageSql } from '../../db/mysql/mysqlReadRepositories';

export interface GuestPageQuery {
  skip: number;
  limit: number;
  q: string | null;
  sort: Record<string, 1 | -1>;
}
export type GuestSummary = Omit<Guest, 'idProofFileData' | 'idProofBackFileData'> & { hasIdProof?: boolean };

/**
 * Data access for guest profiles. Same `custom_guests` documents v1 uses ({ _id: "<hotelId>::<guestId>", ... },
 * soft delete via `deletedAt`), so v1 and v2 can run side by side during the migration.
 */
export interface GuestsRepository {
  list(hotelId: string): Promise<Guest[]>;
  /** One page of guests, without the ID photos, plus the total matching count. */
  page(hotelId: string, q: GuestPageQuery): Promise<{ rows: GuestSummary[]; total: number }>;
  get(hotelId: string, id: string): Promise<Guest | null>;
  findByMobileKey(hotelId: string, mobile10: string): Promise<Guest | null>;
  save(guest: Guest): Promise<Guest>;
  softDelete(hotelId: string, id: string): Promise<boolean>;
}

const docId = (hotelId: string, id: string) => `${hotelId}::${id}`;

function toGuest(doc: any): Guest {
  const { _id, deletedAt: _deletedAt, ...rest } = doc;
  return rest as Guest;
}

function toSummary(doc: any): GuestSummary {
  const { _id, deletedAt: _deletedAt, idProofFileData, idProofBackFileData, ...rest } = doc;
  return { ...rest, hasIdProof: Boolean(idProofFileData || idProofBackFileData || doc.hasIdProof) } as GuestSummary;
}

/** Name / company "starts with", or mobile digits anywhere (people type the last digits of a number). */
function guestSearch(q: string | null): Record<string, unknown> {
  if (!q) return {};
  const digits = q.replace(/\D/g, '');
  if (digits.length >= 3 && digits.length === q.replace(/[\s+()-]/g, '').length) return { mobile: { $regex: digits } };
  return searchFilter(q, ['name', 'companyName', 'email']);
}

const LIST_PROJECTION = { idProofFileData: 0, idProofBackFileData: 0 } as const;

export function mongoGuestsRepository(db: Db): GuestsRepository {
  const col: Collection<any> = db.collection('custom_guests');
  void col.createIndex({ hotelId: 1 }, { name: 'hotelId' }).catch(() => {});
  void col.createIndex({ hotelId: 1, name: 1, _id: 1 }, { name: 'hotel_name' }).catch(() => {});
  void col.createIndex({ hotelId: 1, updatedAt: -1, _id: -1 }, { name: 'hotel_updated' }).catch(() => {});
  const live = (hotelId: string) => ({ hotelId, deletedAt: { $exists: false } });
  const pool = mysqlPoolFromDb(db);
  return {
    async page(hotelId, q) {
      if (pool) {
        return (await queryGuestsPageSql(pool, hotelId, q)) as { rows: GuestSummary[]; total: number };
      }
      const filter = { ...live(hotelId), ...guestSearch(q.q) };
      const hasPhoto = (f: string) => ({ $gt: [{ $ifNull: ['$' + f, ''] }, ''] });
      const [rows, total] = await Promise.all([
        col
          .aggregate([
            { $match: filter },
            { $sort: q.sort },
            { $skip: q.skip },
            { $limit: q.limit },
            // the photos never leave the database for a list, only the fact that they exist
            { $addFields: { hasIdProof: { $or: [hasPhoto('idProofFileData'), hasPhoto('idProofBackFileData')] } } },
            { $project: LIST_PROJECTION },
          ])
          .toArray(),
        col.countDocuments(filter),
      ]);
      return { rows: rows.map(toSummary), total };
    },
    async list(hotelId) {
      return (await col.find(live(hotelId)).sort({ name: 1 }).toArray()).map(toGuest);
    },
    async get(hotelId, id) {
      const doc = await col.findOne({ _id: docId(hotelId, id), deletedAt: { $exists: false } });
      return doc ? toGuest(doc) : null;
    },
    async findByMobileKey(hotelId, mobile10) {
      if (!mobile10) return null;
      const doc = await col.findOne({ ...live(hotelId), mobile: { $regex: `${mobile10}$` } });
      return doc ? toGuest(doc) : null;
    },
    async save(guest) {
      await col.replaceOne({ _id: docId(guest.hotelId, guest.id) }, { ...guest, _id: docId(guest.hotelId, guest.id) }, { upsert: true });
      return guest;
    },
    async softDelete(hotelId, id) {
      const now = new Date().toISOString();
      const res = await col.updateOne({ _id: docId(hotelId, id) }, { $set: { deletedAt: now, updatedAt: now } });
      return res.matchedCount > 0;
    },
  };
}

/** In-memory implementation for tests and local prototyping. */
export function memoryGuestsRepository(seed: Guest[] = []): GuestsRepository & { all(): Guest[] } {
  const rows = new Map<string, Guest & { deletedAt?: string }>(seed.map((g) => [docId(g.hotelId, g.id), { ...g }]));
  return {
    all: () => [...rows.values()],
    async page(hotelId, q) {
      const needle = q.q ? q.q.toLowerCase() : null;
      const digits = q.q ? q.q.replace(/\D/g, '') : '';
      let list = [...rows.values()].filter((g) => g.hotelId === hotelId && !g.deletedAt);
      if (needle) {
        list = list.filter((g) =>
          digits.length >= 3 && digits.length === q.q!.replace(/[\s+()-]/g, '').length
            ? String(g.mobile || '').replace(/\D/g, '').includes(digits)
            : [g.name, g.companyName, g.email].some((v) => String(v || '').toLowerCase().startsWith(needle))
        );
      }
      const [[field, dir]] = Object.entries(q.sort);
      list.sort((a: any, b: any) => (String(a[field] ?? '').localeCompare(String(b[field] ?? '')) || a.id.localeCompare(b.id)) * dir);
      return { rows: list.slice(q.skip, q.skip + q.limit).map((g) => toSummary(g)), total: list.length };
    },
    async list(hotelId) {
      return [...rows.values()].filter((g) => g.hotelId === hotelId && !g.deletedAt).sort((a, b) => a.name.localeCompare(b.name));
    },
    async get(hotelId, id) {
      const g = rows.get(docId(hotelId, id));
      return g && !g.deletedAt ? g : null;
    },
    async findByMobileKey(hotelId, mobile10) {
      return [...rows.values()].find((g) => g.hotelId === hotelId && !g.deletedAt && String(g.mobile).replace(/\D/g, '').endsWith(mobile10)) || null;
    },
    async save(guest) {
      rows.set(docId(guest.hotelId, guest.id), { ...guest });
      return guest;
    },
    async softDelete(hotelId, id) {
      const g = rows.get(docId(hotelId, id));
      if (!g) return false;
      g.deletedAt = new Date().toISOString();
      return true;
    },
  };
}
