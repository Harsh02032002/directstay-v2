import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink, Globe, Loader2, RefreshCw, Search } from 'lucide-react';
import { formatBytes, websiteApi, type SuperAdminSiteRow } from './websiteApi';

type Data = Awaited<ReturnType<typeof websiteApi.saList>>;

const REASON: Record<string, string> = {
  not_published: 'Not published',
  suspended: 'Suspended',
  package: 'Package does not include website',
  subscription: 'Subscription expired',
};

/** SuperAdmin: every hotel's website, domain / SSL status, suspend / restore, storage and template controls. */
export function SuperAdminHotelWebsitesTab() {
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'all' | 'live' | 'issues' | 'none'>('all');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(() => {
    setErr('');
    websiteApi
      .saList()
      .then(setData)
      .catch((e) => setErr(e?.message || 'Could not load websites.'));
  }, []);
  useEffect(load, [load]);

  const rows = useMemo(() => {
    const list = data?.rows || [];
    const term = q.trim().toLowerCase();
    return list.filter((r) => {
      if (term && !`${r.hotelName} ${r.city} ${r.slug} ${r.domains.map((d) => d.host).join(' ')}`.toLowerCase().includes(term)) return false;
      if (filter === 'live') return r.live;
      if (filter === 'none') return !r.hasSite;
      if (filter === 'issues') return r.hasSite && (!r.live || r.domains.some((d) => d.status !== 'verified'));
      return true;
    });
  }, [data, q, filter]);

  const act = async (r: SuperAdminSiteRow, body: Record<string, unknown>, key: string) => {
    setBusy(`${r.hotelId}:${key}`);
    setMsg('');
    try {
      await websiteApi.saUpdate(r.hotelId, body);
      load();
    } catch (e: any) {
      setMsg(e?.message || 'Failed');
    } finally {
      setBusy('');
    }
  };

  if (err) return <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{err}</div>;
  if (!data) return <div className="flex h-40 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>;

  const counts = {
    total: data.rows.length,
    sites: data.rows.filter((r) => r.hasSite).length,
    live: data.rows.filter((r) => r.live).length,
    domains: data.rows.reduce((n, r) => n + r.domains.filter((d) => d.status === 'verified').length, 0),
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Hotel Websites</h2>
          <p className="text-sm text-gray-500">Websites built by hotels with the Website Builder.</p>
        </div>
        <button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700"><RefreshCw className="h-3.5 w-3.5" /> Refresh</button>
      </div>

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {[
          ['Hotels', counts.total],
          ['Websites created', counts.sites],
          ['Live websites', counts.live],
          ['Custom domains', counts.domains],
        ].map(([l, v]) => (
          <div key={String(l)} className="rounded-xl border border-gray-200 bg-white p-3">
            <div className="text-xs text-gray-500">{l}</div>
            <div className="text-2xl font-bold text-gray-900">{v}</div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-3">
        <div className="mb-2 text-sm font-bold text-gray-900">Platform settings</div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs text-gray-700">
            Default storage per hotel (MB)
            <input
              type="number"
              min={5}
              max={2000}
              defaultValue={data.platform.defaultStorageMb}
              onBlur={async (e) => {
                const v = Number(e.target.value);
                if (v && v !== data.platform.defaultStorageMb) {
                  try {
                    await websiteApi.saPlatform({ defaultStorageMb: v });
                    load();
                  } catch (x: any) {
                    setMsg(x?.message || 'Failed');
                  }
                }
              }}
              className="mt-1 block w-28 rounded-lg border border-gray-300 px-2 py-1.5 text-sm"
            />
          </label>
          <div className="text-xs text-gray-500">
            DNS target for custom domains: <code className="rounded bg-gray-100 px-1">{data.platform.dnsTarget}</code>
          </div>
        </div>
        <div className="mt-3 text-xs font-semibold text-gray-700">Templates available to hotels</div>
        <div className="mt-1 flex flex-wrap gap-2">
          {data.templates.map((t) => (
            <label key={t.id} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-2 py-1 text-xs">
              <input
                type="checkbox"
                checked={t.enabled}
                onChange={async (e) => {
                  const disabled = data.templates.filter((x) => (x.id === t.id ? !e.target.checked : !x.enabled)).map((x) => x.id);
                  try {
                    await websiteApi.saPlatform({ disabledTemplates: disabled });
                    load();
                  } catch (x: any) {
                    setMsg(x?.message || 'Failed');
                  }
                }}
              />
              {t.name}
            </label>
          ))}
        </div>
      </div>

      {msg ? <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{msg}</div> : null}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" />
          <input aria-label="Search hotels" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search hotel, city, domain" className="w-full rounded-lg border border-gray-300 py-2 pl-8 pr-3 text-sm" />
        </div>
        {(['all', 'live', 'issues', 'none'] as const).map((f) => (
          <button key={f} type="button" onClick={() => setFilter(f)} className={`rounded-full px-3 py-1 text-xs font-semibold ${filter === f ? 'bg-[#3B2A1E] text-white' : 'bg-white text-gray-700 ring-1 ring-gray-200'}`}>
            {f === 'all' ? 'All' : f === 'live' ? 'Live' : f === 'issues' ? 'Needs attention' : 'No website'}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {rows.map((r) => (
          <div key={r.hotelId} className="rounded-xl border border-gray-200 bg-white p-3">
            <div className="flex flex-wrap items-start gap-2">
              <Globe className="mt-0.5 h-4 w-4 text-gray-400" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-gray-900">{r.hotelName} <span className="font-normal text-gray-500">{r.city}</span></div>
                {r.hasSite ? (
                  <a href={r.previewUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 break-all text-xs text-[#8B691E] underline">
                    {r.url.replace(/^https?:\/\//, '')} <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <div className="text-xs text-gray-500">No website yet</div>
                )}
              </div>
              {r.hasSite ? (
                r.live ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800"><CheckCircle2 className="h-3 w-3" /> Live</span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800"><AlertTriangle className="h-3 w-3" /> {REASON[r.liveReason] || 'Offline'}</span>
                )
              ) : null}
            </div>
            {r.hasSite ? (
              <div className="mt-2 grid gap-2 text-xs text-gray-600 md:grid-cols-3">
                <div>
                  Template: <b>{r.templateId}</b>
                  <br />
                  Published: {r.publishedAt ? new Date(r.publishedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}
                  {r.status === 'suspended' ? <div className="text-red-700">Reason: {r.suspendedReason}</div> : null}
                </div>
                <div>
                  Storage: {formatBytes(r.storageUsedBytes)} / {formatBytes(r.storageLimitBytes)}
                  <div className="mt-1 flex items-center gap-1">
                    <input
                      type="number"
                      aria-label="Storage limit MB"
                      placeholder="MB"
                      defaultValue={r.storageLimitMb ?? ''}
                      className="w-20 rounded border border-gray-300 px-1.5 py-0.5"
                      onBlur={(e) => {
                        const v = e.target.value === '' ? null : Number(e.target.value);
                        if (v !== r.storageLimitMb) void act(r, { storageLimitMb: v }, 'storage');
                      }}
                    />
                    <span className="text-[10px] text-gray-400">blank = default</span>
                  </div>
                </div>
                <div>
                  {r.domains.length ? (
                    r.domains.map((d) => (
                      <div key={d.host} className="flex items-center gap-1">
                        <span className={`h-2 w-2 rounded-full ${d.status === 'verified' ? 'bg-emerald-500' : d.status === 'error' ? 'bg-red-500' : 'bg-amber-400'}`} />
                        <span className="break-all">{d.host}</span>
                        {d.isPrimary ? <span className="text-[10px] text-emerald-700">(primary)</span> : null}
                        {d.error ? <span title={d.error} className="text-[10px] text-red-600">DNS issue</span> : null}
                      </div>
                    ))
                  ) : (
                    <span className="text-gray-400">No custom domain</span>
                  )}
                </div>
              </div>
            ) : null}
            <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-gray-100 pt-2">
              <label className="inline-flex items-center gap-1.5 text-xs text-gray-700">
                Builder access
                <select
                  aria-label="Builder access"
                  value={r.builderEnabled === null ? 'package' : r.builderEnabled ? 'on' : 'off'}
                  disabled={!r.hasSite}
                  onChange={(e) => void act(r, { builderEnabled: e.target.value === 'package' ? null : e.target.value === 'on' }, 'access')}
                  className="rounded border border-gray-300 px-1.5 py-0.5 text-xs"
                >
                  <option value="package">As per package ({r.builderAllowed ? 'allowed' : 'not included'})</option>
                  <option value="on">Always allow</option>
                  <option value="off">Block</option>
                </select>
              </label>
              {r.hasSite ? (
                r.status === 'suspended' ? (
                  <button type="button" disabled={busy === `${r.hotelId}:restore`} onClick={() => void act(r, { action: 'restore' }, 'restore')} className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white disabled:opacity-60">Restore website</button>
                ) : (
                  <button
                    type="button"
                    disabled={busy === `${r.hotelId}:suspend`}
                    onClick={() => {
                      const reason = window.prompt(`Suspend the website of ${r.hotelName}? Reason:`, 'Subscription payment pending');
                      if (reason) void act(r, { action: 'suspend', reason }, 'suspend');
                    }}
                    className="rounded-lg border border-red-300 px-3 py-1 text-xs font-semibold text-red-700 disabled:opacity-60"
                  >
                    Suspend
                  </button>
                )
              ) : null}
            </div>
          </div>
        ))}
        {rows.length === 0 ? <p className="py-6 text-center text-sm text-gray-500">No hotels match.</p> : null}
      </div>
    </div>
  );
}

export default SuperAdminHotelWebsitesTab;
