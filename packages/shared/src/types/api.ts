/**
 * Every write endpoint answers with the SAME shape, so the frontend never has to guess field names
 * (v1 bug: one endpoint returned `booking`, the client read `bookings`, and the screen stayed stale).
 */
export interface WriteResult<T = unknown> {
  success: true;
  /** The record created / updated by this call. */
  data: T;
  /** Every collection this call changed → the changed records (or deleted ids). */
  changes: Partial<Record<CollectionName, { upserted?: unknown[]; deletedIds?: string[] }>>;
}

/** Failure answer of every /api/v2 endpoint (alias kept for older imports). */
export type ApiError = import('../api/contracts').ApiFailure;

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
