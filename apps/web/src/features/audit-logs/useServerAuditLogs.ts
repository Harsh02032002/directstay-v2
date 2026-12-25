// Audit logs live in the server's `audit_logs` collection (not in the state document). This hook loads them from
// GET /api/audit-logs via TanStack React Query when an audit screen opens and merges them with whatever logs are
// already in client state, so nothing disappears: if the request fails or the role may not read the API, the state
// logs are shown as before.
import { useMemo } from 'react';
import type { AuditLog } from '@directstay/shared/types/pms';
import { usePaginatedAuditLogsQuery } from '../../data/readOnlyQueries';

const toMs = (log: any): number => {
  const t = Date.parse(String(log?.dateTime || log?.persistedAt || ''));
  return Number.isFinite(t) ? t : 0;
};

export function mergeAuditLogLists(primary: AuditLog[], secondary: AuditLog[]): AuditLog[] {
  const byId = new Map<string, AuditLog>();
  for (const log of [...(primary || []), ...(secondary || [])]) {
    if (!log) continue;
    const id = String((log as any).id || '');
    if (!id) continue;
    if (!byId.has(id)) byId.set(id, log);
  }
  return Array.from(byId.values()).sort((a, b) => toMs(b) - toMs(a));
}

export function useServerAuditLogs(
  fallbackLogs: AuditLog[],
  opts: { enabled?: boolean; hotelId?: string; page?: number; limit?: number; from?: string; to?: string } = {}
): {
  logs: AuditLog[];
  loading: boolean;
  fromServer: boolean;
  total: number;
  page: number;
  totalPages: number;
  refetch: () => void;
} {
  const enabled = opts.enabled !== false;
  const page = opts.page ?? 1;
  const limit = opts.limit ?? 500;

  const query = usePaginatedAuditLogsQuery({
    enabled,
    hotelId: opts.hotelId,
    page,
    limit,
    from: opts.from,
    to: opts.to,
  });

  const serverLogs = query.data?.logs ?? null;

  const logs = useMemo(
    () => (serverLogs ? mergeAuditLogLists(serverLogs, fallbackLogs || []) : fallbackLogs || []),
    [serverLogs, fallbackLogs]
  );

  return {
    logs,
    loading: query.isFetching,
    fromServer: Boolean(serverLogs),
    total: query.data?.total ?? logs.length,
    page: query.data?.page ?? page,
    totalPages: query.data?.totalPages ?? 1,
    refetch: () => {
      void query.refetch();
    },
  };
}
