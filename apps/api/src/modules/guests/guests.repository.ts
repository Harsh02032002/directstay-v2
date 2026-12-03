import type { Collection, Db } from 'mongodb';
import type { Guest } from '@directstay/shared';

/**
 * Data access for guest profiles. Same `custom_guests` documents v1 uses ({ _id: "<hotelId>::<guestId>", ... },
 * soft delete via `deletedAt`), so v1 and v2 can run side by side during the migration.
 */
export interface GuestsRepository {
  list(hotelId: string): Promise<Guest[]>;
  get(hotelId: string, id: string): Promise<Guest | null>;
  findByMobileKey(hotelId: string, mobile10: string): Promise<Guest | null>;
  save(guest: Guest): Promise<Guest>;
  softDelete(hotelId: string, id: string): Promise<boolean>;
}

const docId = (hotelId: string, id: string) => `${hotelId}::${id}`;

function toGuest(doc: any): Guest {
  const { _id, deletedAt, ...rest } = doc;
  return rest as Guest;
}

export function mongoGuestsRepository(db: Db): GuestsRepository {
  const col: Collection<any> = db.collection('custom_guests');
  void col.createIndex({ hotelId: 1 }, { name: 'hotelId' }).catch(() => {});
  const live = (hotelId: string) => ({ hotelId, deletedAt: { $exists: false } });
  return {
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
