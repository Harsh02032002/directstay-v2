import { z } from 'zod';

/**
 * The API contract shared by the server and the browser. Every /api/v2 endpoint answers with one of these shapes,
 * so the frontend never guesses field names. (v1 endpoints keep their own shapes for compatibility.)
 */
export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
}

export interface PaginationMeta {
  /** Offset pagination (page numbers). */
  page?: number;
  limit: number;
  /** Total matching records (offset mode; may be omitted for very large cursor lists). */
  total?: number;
  totalPages?: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  /** Cursor pagination: pass as ?cursor= to get the next page. */
  nextCursor?: string | null;
}

export interface ApiPage<T> {
  success: true;
  data: T[];
  pagination: PaginationMeta;
  meta?: Record<string, unknown>;
}

export interface ApiFailure {
  success: false;
  error: {
    /** Stable machine-readable code, e.g. "validation_failed", "forbidden_hotel", "duplicate_request". */
    code: string;
    /** Human readable message safe to show to the user. */
    message: string;
    /** Quote this when reporting a problem; it is in the server logs too. */
    requestId?: string;
    details?: unknown;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 25;
export const MAX_PAGE_SIZE = 100;

const numberFromQuery = (def: number) =>
  z
    .union([z.string(), z.number()])
    .optional()
    .transform((v) => (v === undefined || v === '' ? def : Number(v)));

/** Query parameters every list endpoint accepts. Unknown sort fields are refused by each endpoint's whitelist. */
export const ListQuerySchema = z.object({
  page: numberFromQuery(1).pipe(z.number().int().min(1).max(100_000)),
  limit: numberFromQuery(DEFAULT_PAGE_SIZE).pipe(
    z
      .number()
      .int()
      .refine((n) => (PAGE_SIZE_OPTIONS as readonly number[]).includes(n), { message: `limit must be one of ${PAGE_SIZE_OPTIONS.join(', ')}` })
  ),
  cursor: z.string().max(500).optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.string().max(60).optional(),
  order: z.enum(['asc', 'desc']).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'from must be YYYY-MM-DD').optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'to must be YYYY-MM-DD').optional(),
});
export type ListQuery = z.infer<typeof ListQuerySchema>;

/** Live update pushed over SSE after a committed change. Versioned so old clients can ignore new shapes. */
export interface LiveEvent {
  v: 2;
  /** Monotonic per process; clients ignore an id they have already handled. */
  id: string;
  hotelId: string;
  /** What changed, e.g. "posOrders", "stays", "invoices", "payments", "finance". */
  topics: string[];
  /** Specific records, so screens can refetch just those (e.g. { bookingId: "BK-1" }). */
  refs?: Record<string, string>;
  /** State revision after the change (clients that missed events refetch when it jumps). */
  revision?: number;
  at: string;
}
