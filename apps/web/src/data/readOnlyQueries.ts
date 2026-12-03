import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { ApiPage, ApiSuccess, Guest, PaginationMeta } from '@directstay/shared';
import type { AppNotification, AuditLog } from '@directstay/shared/types/pms';
import { api } from './apiClient';
import { queryClient } from './queryClient';
import { getSessionToken } from './session';
import { getCallerSessionHeaders } from './supabaseClient';

export interface PaginatedListParams {
  page?: number;
  limit?: 10 | 25 | 50 | 100;
  q?: string;
  sort?: string;
  order?: 'asc' | 'desc';
  enabled?: boolean;
}

export interface AuditLogsPageResponse {
  success: boolean;
  hotelId?: string;
  total: number;
  page: number;
  skip: number;
  limit: number;
  totalPages: number;
  logs: AuditLog[];
}

export interface AuditLogsQueryParams {
  hotelId?: string;
  page?: number;
  limit?: number;
  from?: string;
  to?: string;
  search?: string;
  action?: string;
  performedBy?: string;
  enabled?: boolean;
}

export interface NotificationsPageResponse {
  success: boolean;
  notifications: AppNotification[];
  unreadCount: number;
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface NotificationsQueryParams {
  page?: number;
  limit?: number;
  unreadOnly?: boolean;
  type?: string;
  enabled?: boolean;
}

function hasClientSession(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(getSessionToken() || getCallerSessionHeaders()['x-session-token']);
}

/**
 * Read-only paginated guest directory backed by Batch 4 `GET /api/v2/guests?page=&limit=`.
 * Never changes how state writes work; cancels stale requests via React Query AbortSignal.
 */
export function usePaginatedGuestsQuery(params: PaginatedListParams = {}) {
  const { page = 1, limit = 25, q = '', sort, order, enabled = true } = params;
  const trimmedQ = q.trim();
  const safeQ = trimmedQ.length >= 2 ? trimmedQ : undefined;

  return useQuery<ApiPage<Guest>>(
    {
      queryKey: ['guests', { page, limit, q: safeQ || '', sort: sort || '', order: order || '' }],
      enabled: enabled && hasClientSession(),
      placeholderData: keepPreviousData,
      queryFn: ({ signal }) =>
        api<ApiPage<Guest>>('/api/v2/guests', {
          query: { page, limit, q: safeQ, sort, order },
          signal,
        }),
    },
    queryClient
  );
}

/**
 * Read-only paginated audit logs backed by `GET /api/audit-logs?page=&limit=`.
 * Query key `['auditLogs', ...]` matches `liveSync.ts` / `liveStateSync.ts` invalidation.
 */
export function usePaginatedAuditLogsQuery(params: AuditLogsQueryParams = {}) {
  const {
    hotelId,
    page = 1,
    limit = 100,
    from,
    to,
    search,
    action,
    performedBy,
    enabled = true,
  } = params;

  return useQuery<AuditLogsPageResponse | null>(
    {
      queryKey: [
        'auditLogs',
        {
          hotelId: hotelId || '',
          page,
          limit,
          from: from || '',
          to: to || '',
          search: search || '',
          action: action || '',
          performedBy: performedBy || '',
        },
      ],
      enabled: enabled && hasClientSession(),
      placeholderData: keepPreviousData,
      queryFn: async ({ signal }) => {
        const headers = getCallerSessionHeaders();
        if (!headers['x-session-token']) return null;
        const qs = new URLSearchParams({
          page: String(Math.max(1, page)),
          limit: String(Math.max(1, Math.min(500, limit))),
        });
        if (hotelId) qs.set('hotelId', hotelId);
        if (from) qs.set('from', from);
        if (to) qs.set('to', to);
        if (search) qs.set('search', search);
        if (action) qs.set('action', action);
        if (performedBy) qs.set('performedBy', performedBy);

        const res = await fetch(`/api/audit-logs?${qs.toString()}`, {
          cache: 'no-store',
          headers: { ...headers },
          signal,
        });
        if (!res.ok) return null;
        const json = await res.json().catch(() => null);
        if (!json?.success || !Array.isArray(json.logs)) return null;
        return {
          success: true,
          hotelId: json.hotelId,
          total: Number(json.total ?? json.logs.length),
          page: Number(json.page ?? page),
          skip: Number(json.skip ?? 0),
          limit: Number(json.limit ?? limit),
          totalPages: Math.max(1, Number(json.totalPages ?? 1)),
          logs: json.logs as AuditLog[],
        };
      },
    },
    queryClient
  );
}

/**
 * Read-only paginated notifications list backed by `GET /api/notifications?page=&limit=`.
 */
export function usePaginatedNotificationsQuery(params: NotificationsQueryParams = {}) {
  const { page = 1, limit = 15, unreadOnly = false, type = '', enabled = true } = params;

  return useQuery<NotificationsPageResponse | null>(
    {
      queryKey: ['notifications', { page, limit, unreadOnly, type }],
      enabled: enabled && hasClientSession(),
      placeholderData: keepPreviousData,
      queryFn: async ({ signal }) => {
        const headers = getCallerSessionHeaders();
        if (!headers['x-session-token']) return null;
        const qs = new URLSearchParams({
          page: String(Math.max(1, page)),
          limit: String(Math.max(1, Math.min(20, limit))),
        });
        if (unreadOnly) qs.set('unreadOnly', 'true');
        if (type) qs.set('type', type);
        const res = await fetch(`/api/notifications?${qs.toString()}`, {
          cache: 'no-store',
          headers: { ...headers },
          signal,
        });
        if (!res.ok) return null;
        const json = await res.json().catch(() => null);
        if (!json?.success || !Array.isArray(json.notifications)) return null;
        return {
          success: true,
          notifications: json.notifications as AppNotification[],
          unreadCount: Number(json.unreadCount ?? 0),
          page: Number(json.page ?? page),
          limit: Number(json.limit ?? limit),
          total: Number(json.total ?? json.notifications.length),
          totalPages: Math.max(1, Number(json.totalPages ?? 1)),
        };
      },
    },
    queryClient
  );
}

/**
 * Read-only SuperAdmin observability metrics backed by `GET /api/v2/system/metrics`.
 */
export function useSystemMetricsQuery(enabled = true) {
  return useQuery<ApiSuccess<Record<string, unknown>>>(
    {
      queryKey: ['systemMetrics'],
      enabled: enabled && hasClientSession(),
      staleTime: 15_000,
      queryFn: ({ signal }) => api<ApiSuccess<Record<string, unknown>>>('/api/v2/system/metrics', { signal }),
    },
    queryClient
  );
}

/**
 * Pure pagination helper for read-only tables that merge server pages with local state.
 */
export function paginateItems<T>(
  items: T[],
  page: number,
  limit: number
): { rows: T[]; pagination: PaginationMeta; startIndex: number; endIndex: number } {
  const safeLimit = Math.max(1, Math.floor(limit || 25));
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  const safePage = Math.min(Math.max(1, Math.floor(page || 1)), totalPages);
  const startIndex = (safePage - 1) * safeLimit;
  const rows = items.slice(startIndex, startIndex + safeLimit);
  const endIndex = startIndex + rows.length;

  return {
    rows,
    startIndex,
    endIndex,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages,
      hasPrevPage: safePage > 1,
      hasNextPage: safePage < totalPages,
    },
  };
}
