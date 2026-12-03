/**
 * Every write endpoint answers with the SAME shape, so the frontend never has to guess field names
 * (v1 bug: one endpoint returned `booking`, the client read `bookings`, and the screen stayed stale).
 */
export interface WriteResult<T = unknown> {
  ok: true;
  /** The record created / updated by this call. */
  data: T;
  /** Every collection this call changed → the changed records (or deleted ids). */
  changes: Partial<Record<CollectionName, { upserted?: unknown[]; deletedIds?: string[] }>>;
}

export interface ApiError {
  ok: false;
  error: { code: string; message: string; details?: unknown };
}

export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  skip: number;
}

export type CollectionName =
  | 'hotels'
  | 'rooms'
  | 'bookings'
  | 'stays'
  | 'guests'
  | 'posOrders'
  | 'invoices'
  | 'payments'
  | 'expenses'
  | 'auditLogs';

/** Pushed over Server-Sent Events after any write, so other open screens refetch. */
export interface ChangeEvent {
  hotelId: string;
  collections: CollectionName[];
  at: string;
}

export type Role = 'SuperAdmin' | 'Owner' | 'Admin' | 'Manager' | 'Reception' | 'Accounts' | 'Housekeeping' | 'Staff';
