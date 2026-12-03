import { z } from 'zod';
import { ListQuerySchema } from '@directstay/shared';

const text = (max: number) => z.string().trim().max(max);
/** A base64 photo (data URI) or a stored media URL; size is checked again by the service. */
const image = z.string().max(3_100_000);

/** What a client may send for a guest. Unknown fields (hotelId, _id, deletedAt …) are dropped, never stored. */
export const GuestInputSchema = z.object({
  id: z.string().trim().min(1).max(80).regex(/^[A-Za-z0-9_.:-]+$/).optional(),
  name: text(200),
  mobile: text(30),
  email: z.union([z.literal(''), z.string().trim().max(200).email()]).optional(),
  nationality: text(60).optional(),
  address: text(500).optional(),
  city: text(100).optional(),
  state: text(100).optional(),
  country: text(100).optional(),
  companyName: text(200).optional(),
  gstNumber: text(20).optional(),
  isVip: z.boolean().optional(),
  notes: text(2000).optional(),
  idType: z.enum(['Aadhaar', 'PAN', 'Passport', 'Driving License', 'Voter ID', 'Other']).optional(),
  idTypeLabel: text(60).optional(),
  idNumber: text(40).optional(),
  idProofFileData: image.optional(),
  idProofBackFileData: image.optional(),
});

export const GuestPatchSchema = GuestInputSchema.partial().omit({ id: true });

export const GuestIdParams = z.object({ id: z.string().min(1).max(80) });

export const GUEST_SORT_FIELDS = { name: 'name', createdAt: 'createdAt', updatedAt: 'updatedAt' } as const;

export const GuestListQuery = ListQuerySchema.pick({ page: true, limit: true, q: true, sort: true, order: true });

/** List rows leave out the ID photos (large); GET /guests/:id returns them. */
export const GuestSummarySchema = GuestInputSchema.omit({ idProofFileData: true, idProofBackFileData: true }).extend({
  id: z.string(),
  hotelId: z.string(),
  hasIdProof: z.boolean().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});
