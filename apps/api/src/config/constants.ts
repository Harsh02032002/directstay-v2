/** Constants shared by the API platform. Business constants live in packages/shared. */

/** Page sizes the API accepts. The default is 25; anything above 100 is refused (never silently raised). */
export const PAGE_SIZES = [10, 25, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 25;
export const MAX_PAGE_SIZE = 100;

/** Searches shorter than this are ignored (avoids full scans on every keystroke). */
export const MIN_SEARCH_LENGTH = 2;
/** Longest accepted search text. */
export const MAX_SEARCH_LENGTH = 100;

/** Exports stream every matching record; this caps one export to protect the server. */
export const MAX_EXPORT_ROWS = 100_000;

export const REQUEST_ID_HEADER = 'x-request-id';
export const IDEMPOTENCY_HEADER = 'idempotency-key';
/** v1 clients send this name. */
export const LEGACY_IDEMPOTENCY_HEADER = 'x-idempotency-key';

/** Routes that may take longer than the normal request timeout (state sync, exports, backups, reports). */
export const LONG_RUNNING_ROUTE_PREFIXES = ['/api/db/sync', '/api/db/state', '/api/v2/exports', '/api/reports', '/api/email', '/api/ai'];
