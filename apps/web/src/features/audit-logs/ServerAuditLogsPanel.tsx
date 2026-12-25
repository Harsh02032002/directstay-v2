import React, { useMemo, useState } from 'react';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import type { AuditLog } from '@directstay/shared/types/pms';
import type { AuditLogEntry } from '@directstay/shared/types/hub';
import { AuditLogsModule } from './AuditLogsModule';
import { useServerAuditLogs } from './useServerAuditLogs';

/**
 * Admin audit log screen backed by GET /api/audit-logs (full history from the audit_logs collection), merged with
 * the logs already in client state so the screen never shows less than before.
 */
export const ServerAuditLogsPanel: React.FC<{
  appAuditLogs: AuditLog[];
  currentRole: string;
}> = ({ appAuditLogs, currentRole }) => {
  // Load exactly the period picked on screen (today by default), counted in India time.
  const [range, setRange] = useState(() => ({
    from: getTodayIst(),
    to: getTodayIst(),
  }));
  const isoRange = useMemo(() => {
    const ok = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);
    const fromMs = ok(range.from) ? Date.parse(`${range.from}T00:00:00+05:30`) : NaN;
    const toMs = ok(range.to) ? Date.parse(`${range.to}T23:59:59.999+05:30`) : NaN;
    return {
      from: Number.isFinite(fromMs) ? new Date(fromMs).toISOString() : undefined,
      to: Number.isFinite(toMs) ? new Date(toMs).toISOString() : undefined,
    };
  }, [range]);
  const { logs, loading } = useServerAuditLogs(appAuditLogs, isoRange);
  const entries: AuditLogEntry[] = useMemo(
    () =>
      logs.map((a) => {
        // Some older entries saved their time as `timestamp` (and actor as `user` / `role`) instead of `dateTime`.
        const at = a.dateTime || (a as any).timestamp || a.persistedAt || '';
        return {
          id: a.id,
          timestamp: at ? new Date(at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '',
          actorName: a.performedBy || a.actorUsername || (a as any).user || 'User',
          actorRole: a.actorRole || (a as any).role || currentRole,
          module: 'PMS',
          action: a.action,
          details: a.details,
          severity: a.outcome === 'failed' || (a.outcome as string) === 'failure' ? 'warning' : 'info',
        };
      }) as AuditLogEntry[],
    [logs, currentRole]
  );
  return (
    <AuditLogsModule
      logs={entries}
      loading={loading}
      onDateRangeChange={(from, to) => setRange((prev) => (prev.from === from && prev.to === to ? prev : { from, to }))}
    />
  );
};
