import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Copy,
  Eye,
  EyeOff,
  ExternalLink,
  GripVertical,
  Loader2,
  Monitor,
  Plus,
  Redo2,
  Save,
  Smartphone,
  Tablet,
  Trash2,
  Undo2,
  ChevronUp,
  ChevronDown,
  Rocket,
  Globe,
  CheckCircle2,
  AlertTriangle,
  Settings2,
  FileText,
} from 'lucide-react';
import {
  newWebsiteId,
  normalizeWebsiteContent,
  SECTION_LABELS,
  SECTION_TYPES,
  slugify,
  type SectionType,
  type WebsiteContent,
  type WebsitePage,
  type WebsiteSection,
} from '@directstay/shared/website/model';
import { buildTemplateContent } from '@directstay/shared/website/templates';
import { renderWebsitePath, type RenderContext } from '@directstay/shared/website/render';
import { Field, Label, MediaContext, SECTION_DEFAULTS, SECTION_FIELDS, SectionStyleFields, Select, TextInput, Toggle } from './fields';
import { BlogPanel, DesignPanel, DomainPanel, MediaPanel, SeoFields, SeoPanel, SettingsPanel, VersionsPanel } from './panels';
import { ApiError, websiteApi, type SiteInfo, type WebsiteBootstrap } from './websiteApi';

type Tab = 'pages' | 'design' | 'settings' | 'seo' | 'blog' | 'domain' | 'versions' | 'media';
const TABS: Array<[Tab, string]> = [
  ['pages', 'Pages'],
  ['design', 'Design'],
  ['settings', 'Settings'],
  ['seo', 'SEO'],
  ['blog', 'Blog'],
  ['domain', 'Domain'],
  ['media', 'Photos'],
  ['versions', 'Versions'],
];

const DEVICE_WIDTH = { desktop: '100%', tablet: '820px', mobile: '390px' } as const;
type Device = keyof typeof DEVICE_WIDTH;

const PAGE_KIND_LABEL: Record<string, string> = {
  home: 'Home', about: 'About us', rooms: 'Rooms', facilities: 'Facilities', gallery: 'Gallery', offers: 'Offers', contact: 'Contact',
  privacy: 'Privacy policy', cancellation: 'Cancellation policy', terms: 'Terms & conditions', custom: 'Custom page',
};

const LIVE_REASON: Record<string, string> = {
  not_published: 'Not published yet',
  suspended: 'Suspended by DirectStay',
  package: 'Not included in your package',
  subscription: 'Subscription expired',
};

function useHistory(initial: WebsiteContent) {
  const [state, setState] = useState({ past: [] as WebsiteContent[], present: initial, future: [] as WebsiteContent[] });
  const lastKey = useRef<{ key: string; at: number } | null>(null);
  const update = useCallback((fn: (c: WebsiteContent) => WebsiteContent, coalesceKey?: string) => {
    setState((s) => {
      const next = fn(s.present);
      if (next === s.present) return s;
      const now = Date.now();
      const coalesce = coalesceKey && lastKey.current && lastKey.current.key === coalesceKey && now - lastKey.current.at < 1200;
      lastKey.current = coalesceKey ? { key: coalesceKey, at: now } : null;
      return { past: coalesce ? s.past : [...s.past.slice(-49), s.present], present: next, future: [] };
    });
  }, []);
  const reset = useCallback((c: WebsiteContent) => setState({ past: [], present: c, future: [] }), []);
  const undo = useCallback(() => setState((s) => (s.past.length ? { past: s.past.slice(0, -1), present: s.past[s.past.length - 1], future: [s.present, ...s.future] } : s)), []);
  const redo = useCallback(() => setState((s) => (s.future.length ? { past: [...s.past, s.present], present: s.future[0], future: s.future.slice(1) } : s)), []);
  return { content: state.present, canUndo: state.past.length > 0, canRedo: state.future.length > 0, update, reset, undo, redo };
}

function Preview({ content, boot, path, device, onNavigate, siteSlug, canonical }: { content: WebsiteContent; boot: WebsiteBootstrap; path: string; device: Device; onNavigate: (p: string) => void; siteSlug: string; canonical: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [html, setHtml] = useState('');
  useEffect(() => {
    const t = window.setTimeout(() => {
      const ctx: RenderContext = { mode: 'preview', basePath: '', canonicalBase: canonical, path, siteSlug, rooms: boot.rooms, apiBase: '', todayIso: boot.today, bookingView: null };
      const out = renderWebsitePath(normalizeWebsiteContent(content), ctx);
      setHtml(out.html || '<p style="font:14px system-ui;padding:24px">Page not found.</p>');
    }, 250);
    return () => window.clearTimeout(t);
  }, [content, path, boot, siteSlug, canonical]);
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.source !== ref.current?.contentWindow) return;
      if (e.data && e.data.type === 'ds-site-nav' && typeof e.data.path === 'string') onNavigate(e.data.path.split('?')[0] || '/');
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [onNavigate]);
  return (
    <div className="flex h-full justify-center overflow-auto bg-gray-200 p-2">
      <iframe
        ref={ref}
        title="Website preview"
        sandbox="allow-scripts"
        srcDoc={html}
        className="h-full rounded-lg border border-gray-300 bg-white shadow"
        style={{ width: DEVICE_WIDTH[device], maxWidth: '100%', minHeight: 600 }}
      />
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ onboarding

function TemplateGallery({ boot, onCreated }: { boot: WebsiteBootstrap; onCreated: (s: SiteInfo) => void }) {
  const [picked, setPicked] = useState(boot.templates[0]?.id || 'boutique');
  const [slug, setSlug] = useState(boot.suggestedSlug);
  const [slugState, setSlugState] = useState<{ ok: boolean; msg: string } | null>(null);
  const [device, setDevice] = useState<Device>('desktop');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const previewContent = useMemo(() => buildTemplateContent(picked as any, boot.hotel as any), [picked, boot.hotel]);
  useEffect(() => {
    if (!slug) return setSlugState(null);
    const t = window.setTimeout(() => {
      websiteApi
        .slugAvailable(slug)
        .then((r) => setSlugState(r.available ? { ok: true, msg: 'Available' } : { ok: false, msg: r.error || 'Already taken' }))
        .catch(() => setSlugState(null));
    }, 400);
    return () => window.clearTimeout(t);
  }, [slug]);
  const create = async () => {
    setBusy(true);
    setErr('');
    try {
      const r = await websiteApi.create(picked, slug);
      onCreated(r.site);
    } catch (e: any) {
      setErr(e?.message || 'Could not create the website.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Create your hotel website</h2>
          <p className="text-sm text-gray-600">Pick a template. Your rooms, rates and live availability come from DirectStay automatically, and website bookings go straight into Reservations.</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {boot.templates.map((t) => (
            <button
              type="button"
              key={t.id}
              onClick={() => setPicked(t.id)}
              className={`overflow-hidden rounded-xl border text-left transition ${picked === t.id ? 'border-[#C9A24A] ring-2 ring-[#C9A24A]/40' : 'border-gray-200 hover:border-gray-300'}`}
            >
              <div className="relative h-16" style={{ background: `linear-gradient(135deg, ${t.theme.primary}, ${t.theme.accent})` }}>
                {picked === t.id ? <CheckCircle2 className="absolute right-1.5 top-1.5 h-4 w-4 text-white" /> : null}
              </div>
              <div className="p-2">
                <div className="text-sm font-bold text-gray-900">{t.name}</div>
                <div className="line-clamp-2 text-[11px] text-gray-500">{t.bestFor || t.description}</div>
              </div>
            </button>
          ))}
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-3">
          <Label help="Your free address. You can connect your own domain later.">Web address</Label>
          <div className="flex items-center rounded-lg border border-gray-300 bg-gray-50 text-sm">
            <span className="pl-3 text-gray-500">/site/</span>
            <input aria-label="Web address" className="min-w-0 flex-1 bg-transparent px-1 py-2 focus:outline-none" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} />
          </div>
          {slugState ? <div className={`mt-1 text-xs ${slugState.ok ? 'text-emerald-700' : 'text-red-600'}`}>{slugState.msg}</div> : null}
          {err ? <div className="mt-2 rounded bg-red-50 px-2 py-1 text-xs text-red-700">{err}</div> : null}
          <button type="button" disabled={busy || !slug || slugState?.ok === false} onClick={create} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#3B2A1E] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />} Create website with this template
          </button>
        </div>
      </div>
      <div className="flex min-h-[640px] flex-col overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="flex items-center justify-between border-b border-gray-200 px-3 py-2">
          <div className="text-sm font-semibold text-gray-700">Live preview</div>
          <DeviceSwitch device={device} setDevice={setDevice} />
        </div>
        <div className="flex-1">
          <Preview content={previewContent} boot={boot} path="/" device={device} onNavigate={() => {}} siteSlug={slug} canonical="" />
        </div>
      </div>
    </div>
  );
}

function DeviceSwitch({ device, setDevice }: { device: Device; setDevice: (d: Device) => void }) {
  const b = (d: Device, Icon: any, label: string) => (
    <button type="button" aria-label={label} title={label} onClick={() => setDevice(d)} className={`rounded-md p-1.5 ${device === d ? 'bg-[#3B2A1E] text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
      <Icon className="h-4 w-4" />
    </button>
  );
  return (
    <div className="flex items-center gap-1">
      {b('desktop', Monitor, 'Desktop')}
      {b('tablet', Tablet, 'Tablet')}
      {b('mobile', Smartphone, 'Mobile')}
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ pages panel

function PagesPanel({ content, update, pageId, setPageId, sectionId, setSectionId, onPreviewPath }: {
  content: WebsiteContent;
  update: (fn: (c: WebsiteContent) => WebsiteContent, k?: string) => void;
  pageId: string;
  setPageId: (id: string) => void;
  sectionId: string | null;
  setSectionId: (id: string | null) => void;
  onPreviewPath: (p: string) => void;
}) {
  const page = content.pages.find((p) => p.id === pageId) || content.pages[0];
  const [showPageSettings, setShowPageSettings] = useState(false);
  const [adding, setAdding] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [copiedTo, setCopiedTo] = useState('');
  useEffect(() => {
    if (!copiedTo) return;
    const t = window.setTimeout(() => setCopiedTo(''), 3000);
    return () => window.clearTimeout(t);
  }, [copiedTo]);
  const setPage = (fn: (p: WebsitePage) => WebsitePage, k?: string) => update((c) => ({ ...c, pages: c.pages.map((p) => (p.id === page.id ? fn(p) : p)) }), k);
  const setSections = (fn: (s: WebsiteSection[]) => WebsiteSection[]) => setPage((p) => ({ ...p, sections: fn(p.sections) }));
  const section = page?.sections.find((s) => s.id === sectionId) || null;

  if (section) {
    const fields = SECTION_FIELDS[section.type];
    return (
      <div className="space-y-3">
        <button type="button" aria-label="Back to sections" onClick={() => setSectionId(null)} className="inline-flex items-center gap-1 text-xs font-semibold text-gray-600"><ArrowLeft className="h-3.5 w-3.5" /> {page.title}</button>
        <div className="rounded-xl border border-gray-200 bg-white p-3">
          <div className="mb-3 text-sm font-bold text-gray-900">{SECTION_LABELS[section.type]}</div>
          {section.type === 'rooms' || section.type === 'booking' ? (
            <p className="mb-3 rounded-lg bg-emerald-50 px-2 py-1.5 text-[11px] text-emerald-800">Rooms, photos, rates and availability come live from DirectStay. Edit them in Rooms setup.</p>
          ) : null}
          <div className="space-y-3">
            {fields.map((f) => (
              <Field
                key={f.k}
                spec={f}
                value={section.props[f.k]}
                onChange={(v) => setSections((ss) => ss.map((s) => (s.id === section.id ? { ...s, props: { ...s.props, [f.k]: v } } : s)))}
              />
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-3">
          <div className="mb-2 text-sm font-bold text-gray-900">Section style</div>
          <SectionStyleFields section={section} onChange={(style) => setSections((ss) => ss.map((s) => (s.id === section.id ? { ...s, style } : s)))} />
        </div>
      </div>
    );
  }

  const moveSection = (from: number, to: number) => {
    if (to < 0 || to >= page.sections.length || from === to) return;
    setSections((ss) => {
      const next = ss.slice();
      const [m] = next.splice(from, 1);
      next.splice(to, 0, m);
      return next;
    });
  };

  const addPage = () => {
    const id = newWebsiteId('pg');
    update((c) => {
      const title = `New page ${c.pages.length}`;
      return { ...c, pages: [...c.pages, { id, kind: 'custom', slug: slugify(title), title, navLabel: 'New page', showInNav: true, showInFooter: true, navParentId: '', status: 'draft', sections: [{ id: newWebsiteId('sec'), type: 'text', hidden: false, style: { background: 'default', paddingY: 'md', align: 'left', hideOnMobile: false }, props: { heading: title, body: '<p>Write your content here.</p>' } }], seo: { title: '', description: '', keyword: '', ogImage: '', noindex: false } }] };
    });
    setPageId(id);
    setShowPageSettings(true);
  };

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-gray-200 bg-white p-2">
        <div className="mb-1 flex items-center justify-between px-1">
          <div className="text-xs font-bold uppercase tracking-wide text-gray-500">Pages</div>
          <button type="button" onClick={addPage} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold text-[#8B691E] hover:bg-amber-50"><Plus className="h-3.5 w-3.5" /> Page</button>
        </div>
        <div className="max-h-56 space-y-0.5 overflow-auto">
          {content.pages.map((p, i) => (
            <div key={p.id} className={`flex items-center gap-1 rounded-lg px-2 py-1.5 ${p.id === page.id ? 'bg-amber-50 ring-1 ring-[#C9A24A]/50' : 'hover:bg-gray-50'}`}>
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => { setPageId(p.id); onPreviewPath(p.kind === 'home' ? '/' : `/${p.slug}`); }}>
                <div className="truncate text-sm font-medium text-gray-900">{p.title}</div>
                <div className="truncate text-[10px] text-gray-500">/{p.slug} {p.status === 'draft' ? '· hidden' : ''} {!p.showInNav ? '· not in menu' : ''} {p.showInFooter === false ? '· not in footer' : ''} {p.navParentId ? `· under ${content.pages.find((x) => x.id === p.navParentId)?.navLabel || '?'}` : ''}</div>
              </button>
              {i > 0 ? (
                <>
                  <button type="button" aria-label="Move page up" className="rounded p-0.5 text-gray-500 hover:bg-gray-200 disabled:opacity-30" disabled={i <= 1} onClick={() => update((c) => { const ps = c.pages.slice(); [ps[i - 1], ps[i]] = [ps[i], ps[i - 1]]; return { ...c, pages: ps }; })}><ChevronUp className="h-3.5 w-3.5" /></button>
                  <button type="button" aria-label="Move page down" className="rounded p-0.5 text-gray-500 hover:bg-gray-200 disabled:opacity-30" disabled={i >= content.pages.length - 1} onClick={() => update((c) => { const ps = c.pages.slice(); [ps[i + 1], ps[i]] = [ps[i], ps[i + 1]]; return { ...c, pages: ps }; })}><ChevronDown className="h-3.5 w-3.5" /></button>
                </>
              ) : null}
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-2">
        <div className="flex items-center justify-between px-1">
          <div className="truncate text-sm font-bold text-gray-900">{page.title}</div>
          <button type="button" onClick={() => setShowPageSettings((v) => !v)} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold text-gray-600 hover:bg-gray-100"><Settings2 className="h-3.5 w-3.5" /> Page settings</button>
        </div>
        {showPageSettings ? (
          <div className="mt-2 space-y-2 border-t border-gray-100 pt-2">
            <div>
              <Label>Page title</Label>
              <TextInput ariaLabel="Page title" value={page.title} onChange={(v) => setPage((p) => ({ ...p, title: v }), `pt.${page.id}`)} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Menu label</Label>
                <TextInput ariaLabel="Menu label" value={page.navLabel} onChange={(v) => setPage((p) => ({ ...p, navLabel: v }), `pn.${page.id}`)} />
              </div>
              <div>
                <Label>URL slug</Label>
                <TextInput ariaLabel="URL slug" value={page.kind === 'home' ? '(home)' : page.slug} onChange={(v) => page.kind !== 'home' && setPage((p) => ({ ...p, slug: slugify(v) }), `ps.${page.id}`)} />
              </div>
            </div>
            <div className="text-[11px] text-gray-500">Type: {PAGE_KIND_LABEL[page.kind] || page.kind}</div>
            <Toggle checked={page.showInNav} onChange={(v) => setPage((p) => ({ ...p, showInNav: v }))} label="Show in top menu" />
            {page.kind !== 'home' && page.showInNav ? (
              <div>
                <Label>Show under menu item (dropdown)</Label>
                <Select
                  value={page.navParentId || ''}
                  onChange={(v) => setPage((p) => ({ ...p, navParentId: v }))}
                  opts={[['', '— Top level (no dropdown) —'], ...content.pages.filter((p) => p.id !== page.id && p.showInNav && !p.navParentId && !content.pages.some((k) => k.navParentId === page.id)).map((p) => [p.id, p.navLabel || p.title] as [string, string])]}
                />
              </div>
            ) : null}
            <Toggle checked={page.showInFooter !== false} onChange={(v) => setPage((p) => ({ ...p, showInFooter: v }))} label="Show in footer" />
            {page.kind !== 'home' ? <Toggle checked={page.status === 'published'} onChange={(v) => setPage((p) => ({ ...p, status: v ? 'published' : 'draft' }))} label="Page is visible on the website" /> : null}
            <SeoFields seo={page.seo} onChange={(seo) => setPage((p) => ({ ...p, seo }), `pseo.${page.id}`)} />
            {page.kind !== 'home' ? (
              <button
                type="button"
                onClick={() => {
                  if (!window.confirm(`Delete the page "${page.title}"?`)) return;
                  update((c) => ({ ...c, pages: c.pages.filter((p) => p.id !== page.id) }));
                  setPageId(content.pages[0].id);
                  setShowPageSettings(false);
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete page
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="space-y-1.5">
        {page.sections.map((s, i) => (
          <div
            key={s.id}
            draggable
            onDragStart={() => setDragIdx(i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragIdx !== null) moveSection(dragIdx, i);
              setDragIdx(null);
            }}
            className={`group flex items-center gap-1 rounded-lg border bg-white px-1.5 py-1.5 ${dragIdx === i ? 'opacity-50' : ''} ${s.hidden ? 'border-dashed border-gray-300' : 'border-gray-200'}`}
          >
            <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-gray-400" aria-hidden />
            <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setSectionId(s.id)}>
              <div className={`truncate text-sm font-medium ${s.hidden ? 'text-gray-400 line-through' : 'text-gray-900'}`}>{SECTION_LABELS[s.type]}</div>
              {s.props.heading ? <div className="truncate text-[11px] text-gray-500">{s.props.heading}</div> : null}
            </button>
            <button type="button" aria-label="Move up" title="Move up" className="rounded p-1 text-gray-500 hover:bg-gray-100 disabled:opacity-30" disabled={i === 0} onClick={() => moveSection(i, i - 1)}><ChevronUp className="h-3.5 w-3.5" /></button>
            <button type="button" aria-label="Move down" title="Move down" className="rounded p-1 text-gray-500 hover:bg-gray-100 disabled:opacity-30" disabled={i === page.sections.length - 1} onClick={() => moveSection(i, i + 1)}><ChevronDown className="h-3.5 w-3.5" /></button>
            <button type="button" aria-label={s.hidden ? 'Show' : 'Hide'} title={s.hidden ? 'Show' : 'Hide'} className="rounded p-1 text-gray-500 hover:bg-gray-100" onClick={() => setSections((ss) => ss.map((x) => (x.id === s.id ? { ...x, hidden: !x.hidden } : x)))}>
              {s.hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
            <button type="button" aria-label="Duplicate" title="Duplicate" className="rounded p-1 text-gray-500 hover:bg-gray-100" onClick={() => setSections((ss) => { const next = ss.slice(); next.splice(i + 1, 0, { ...JSON.parse(JSON.stringify(s)), id: newWebsiteId('sec') }); return next; })}><Copy className="h-3.5 w-3.5" /></button>
            {content.pages.length > 1 ? (
              <select
                aria-label="Copy section to another page"
                title="Copy to another page"
                className="w-6 cursor-pointer appearance-none rounded bg-transparent p-1 text-center text-xs text-gray-500 hover:bg-gray-100"
                value=""
                onChange={(e) => {
                  const to = e.target.value;
                  if (!to) return;
                  const copy = { ...JSON.parse(JSON.stringify(s)), id: newWebsiteId('sec') };
                  update((c) => ({ ...c, pages: c.pages.map((pg) => (pg.id === to ? { ...pg, sections: [...pg.sections, copy] } : pg)) }));
                  setCopiedTo(content.pages.find((pg) => pg.id === to)?.title || '');
                }}
              >
                <option value="">⇢</option>
                {content.pages.filter((pg) => pg.id !== page.id).map((pg) => <option key={pg.id} value={pg.id}>Copy to: {pg.title}</option>)}
              </select>
            ) : null}
            <button type="button" aria-label="Delete" title="Delete" className="rounded p-1 text-red-600 hover:bg-red-50" onClick={() => window.confirm(`Delete "${SECTION_LABELS[s.type]}"?`) && setSections((ss) => ss.filter((x) => x.id !== s.id))}><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        ))}
        {copiedTo ? <div role="status" className="rounded-lg bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700">Section copied to “{copiedTo}”.</div> : null}
        {adding ? (
          <div className="rounded-xl border border-gray-200 bg-white p-2">
            <div className="mb-1 flex items-center justify-between"><span className="text-xs font-bold text-gray-700">Add a section</span><button type="button" className="text-xs text-gray-500" onClick={() => setAdding(false)}>Cancel</button></div>
            <div className="grid grid-cols-2 gap-1">
              {SECTION_TYPES.map((t: SectionType) => (
                <button
                  type="button"
                  key={t}
                  onClick={() => {
                    const id = newWebsiteId('sec');
                    setSections((ss) => [...ss, { id, type: t, hidden: false, style: { background: 'default', paddingY: 'md', align: t === 'cta' ? 'center' : 'left', hideOnMobile: false }, props: JSON.parse(JSON.stringify(SECTION_DEFAULTS[t])) }]);
                    setAdding(false);
                    setSectionId(id);
                  }}
                  className="rounded-lg border border-gray-200 px-2 py-1.5 text-left text-xs font-medium text-gray-800 hover:border-[#C9A24A] hover:bg-amber-50"
                >
                  {SECTION_LABELS[t]}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-gray-400 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-white">
            <Plus className="h-4 w-4" /> Add section
          </button>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ builder

function Builder({ boot, initialSite, onSiteReplaced: _onSiteReplaced }: { boot: WebsiteBootstrap; initialSite: SiteInfo; onSiteReplaced: (s: SiteInfo) => void }) {
  const [site, setSite] = useState<SiteInfo>(initialSite);
  const hist = useHistory(initialSite.draft);
  const { content, update, undo, redo, canUndo, canRedo, reset } = hist;
  const [savedContent, setSavedContent] = useState<WebsiteContent>(initialSite.draft);
  const versionRef = useRef(initialSite.version);
  const [tab, setTab] = useState<Tab>('pages');
  const [pageId, setPageId] = useState(initialSite.draft.pages[0]?.id || '');
  const [sectionId, setSectionId] = useState<string | null>(null);
  const [previewPath, setPreviewPath] = useState('/');
  const [device, setDevice] = useState<Device>('desktop');
  const [saving, setSaving] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [mobileView, setMobileView] = useState<'edit' | 'preview'>('edit');
  const dirty = content !== savedContent;

  const flash = (ok: boolean, text: string) => {
    setToast({ ok, text });
    window.setTimeout(() => setToast(null), 4500);
  };

  const save = useCallback(
    async (checkpoint = false): Promise<boolean> => {
      if (content === savedContent && !checkpoint) return true;
      setSaving('saving');
      try {
        const r = await websiteApi.saveDraft(content, versionRef.current, checkpoint);
        versionRef.current = r.version;
        setSavedContent(content);
        setSite((s) => ({ ...s, version: r.version, hasUnpublishedChanges: true, updatedAt: r.updatedAt }));
        setSaving('saved');
        return true;
      } catch (e: any) {
        setSaving('error');
        flash(false, e instanceof ApiError && e.status === 409 ? 'This website was changed in another window. Reload the page to continue.' : e?.message || 'Could not save.');
        return false;
      }
    },
    [content, savedContent]
  );

  // autosave the draft 3 s after the last change
  useEffect(() => {
    if (!dirty) return;
    const t = window.setTimeout(() => void save(false), 3000);
    return () => window.clearTimeout(t);
  }, [content, dirty, save]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const editable = (e.target as HTMLElement)?.isContentEditable || tag === 'INPUT' || tag === 'TEXTAREA';
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !editable) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void save(true);
      }
    };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('beforeunload', onLeave);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('beforeunload', onLeave);
    };
  }, [undo, redo, save, dirty]);

  const publish = async () => {
    setPublishing(true);
    try {
      if (!(await save(false))) return;
      const r = await websiteApi.publish();
      setSite(r.site);
      versionRef.current = r.site.version;
      flash(true, 'Your website is live!');
    } catch (e: any) {
      flash(false, e?.message || 'Could not publish.');
    } finally {
      setPublishing(false);
    }
  };

  const mediaCtx = useMemo(
    () => ({
      media: site.media,
      roomImages: Array.from(new Set(boot.rooms.flatMap((r) => r.images))),
      onUploaded: (url: string, name: string, size: number, used: number) =>
        setSite((s) => (s.media.some((m) => m.url === url) ? { ...s, storageUsedBytes: used } : { ...s, media: [...s.media, { url, name, size, at: new Date().toISOString() }], storageUsedBytes: used })),
      onError: (msg: string) => flash(false, msg),
    }),
    [site.media, boot.rooms]
  );

  const applyServerDraft = (draft: WebsiteContent, version: number) => {
    versionRef.current = version;
    reset(draft);
    setSavedContent(draft);
    setSite((s) => ({ ...s, version, draft, hasUnpublishedChanges: true }));
    setPageId(draft.pages[0]?.id || '');
    setSectionId(null);
  };

  const liveUrl = site.urls.canonical;
  const statusChip = site.live ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800"><CheckCircle2 className="h-3 w-3" /> Live</span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800"><AlertTriangle className="h-3 w-3" /> {LIVE_REASON[site.liveReason] || 'Offline'}</span>
  );

  return (
    <MediaContext.Provider value={mediaCtx}>
      <div className="flex h-[calc(100vh-120px)] min-h-[640px] flex-col overflow-hidden rounded-xl border border-gray-200 bg-gray-50">
        {/* top bar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 bg-white px-3 py-2">
          <Globe className="h-5 w-5 text-[#8B691E]" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
              <span className="truncate">{content.settings.hotelName || 'Hotel website'}</span>
              {statusChip}
            </div>
            <a href={liveUrl} target="_blank" rel="noreferrer" className="block truncate text-[11px] text-[#8B691E] underline">{liveUrl.replace(/^https?:\/\//, '')}</a>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            <span className="hidden text-[11px] text-gray-500 sm:inline">
              {saving === 'saving' ? 'Saving…' : dirty ? 'Unsaved changes' : saving === 'error' ? 'Not saved' : site.hasUnpublishedChanges && site.published ? 'Draft saved · not published' : 'All changes saved'}
            </span>
            <button type="button" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!canUndo} onClick={undo} className="rounded-md p-1.5 text-gray-600 hover:bg-gray-100 disabled:opacity-30"><Undo2 className="h-4 w-4" /></button>
            <button type="button" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!canRedo} onClick={redo} className="rounded-md p-1.5 text-gray-600 hover:bg-gray-100 disabled:opacity-30"><Redo2 className="h-4 w-4" /></button>
            <div className="hidden md:block"><DeviceSwitch device={device} setDevice={setDevice} /></div>
            <button type="button" onClick={() => void save(true)} className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-800 hover:bg-gray-50">
              {saving === 'saving' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save draft
            </button>
            {site.published ? (
              <a href={liveUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-800 hover:bg-gray-50">
                <ExternalLink className="h-3.5 w-3.5" /> View site
              </a>
            ) : null}
            <button type="button" disabled={publishing || site.status === 'suspended'} onClick={publish} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50">
              {publishing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Rocket className="h-3.5 w-3.5" />} {site.published ? 'Publish changes' : 'Publish'}
            </button>
          </div>
        </div>
        {site.status === 'suspended' ? <div className="bg-red-50 px-3 py-1.5 text-xs text-red-800">Suspended by DirectStay: {site.suspendedReason}. Please contact support.</div> : null}
        {toast ? <div className={`px-3 py-1.5 text-xs font-semibold ${toast.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{toast.text}</div> : null}

        {/* mobile switch */}
        <div className="flex border-b border-gray-200 bg-white md:hidden">
          {(['edit', 'preview'] as const).map((v) => (
            <button key={v} type="button" onClick={() => setMobileView(v)} className={`flex-1 py-2 text-xs font-semibold ${mobileView === v ? 'border-b-2 border-[#C9A24A] text-gray-900' : 'text-gray-500'}`}>
              {v === 'edit' ? 'Edit' : 'Preview'}
            </button>
          ))}
        </div>

        <div className="flex min-h-0 flex-1">
          <div className={`${mobileView === 'edit' ? 'flex' : 'hidden'} w-full shrink-0 flex-col border-r border-gray-200 bg-gray-50 md:flex md:w-[360px]`}>
            <div className="flex gap-1 overflow-x-auto border-b border-gray-200 bg-white px-2 py-1.5">
              {TABS.map(([id, label]) => (
                <button key={id} type="button" onClick={() => { setTab(id); setSectionId(null); }} className={`shrink-0 rounded-md px-2 py-1 text-xs font-semibold ${tab === id ? 'bg-[#3B2A1E] text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
                  {label}
                </button>
              ))}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              {tab === 'pages' ? (
                <PagesPanel content={content} update={update} pageId={pageId} setPageId={setPageId} sectionId={sectionId} setSectionId={setSectionId} onPreviewPath={setPreviewPath} />
              ) : tab === 'design' ? (
                <DesignPanel
                  content={content}
                  update={update}
                  templates={boot.templates}
                  onChangeTemplate={async (id, mode) => {
                    if (!(await save(false))) return;
                    try {
                      const r = await websiteApi.changeTemplate(id, mode);
                      applyServerDraft(r.draft, r.version);
                      flash(true, mode === 'replace' ? 'Template applied. Your old version is in Versions.' : 'Style applied.');
                    } catch (e: any) {
                      flash(false, e?.message || 'Failed');
                    }
                  }}
                />
              ) : tab === 'settings' ? (
                <SettingsPanel content={content} update={update} />
              ) : tab === 'seo' ? (
                <SeoPanel content={content} update={update} />
              ) : tab === 'blog' ? (
                <BlogPanel content={content} update={update} onPreview={setPreviewPath} />
              ) : tab === 'domain' ? (
                <DomainPanel site={site} dns={boot.dns} onSite={(patch) => setSite((s) => ({ ...s, ...patch }))} />
              ) : tab === 'media' ? (
                <MediaPanel
                  site={site}
                  onDelete={async (url) => {
                    try {
                      const r = await websiteApi.deleteMedia(url);
                      setSite((s) => ({ ...s, media: r.media, storageUsedBytes: r.storageUsedBytes }));
                    } catch (e: any) {
                      flash(false, e?.message || 'Failed');
                    }
                  }}
                />
              ) : (
                <VersionsPanel
                  version={site.version}
                  onRestore={async (id) => {
                    if (!(await save(false))) return;
                    try {
                      const r = await websiteApi.restore(id);
                      applyServerDraft(r.draft, r.version);
                      flash(true, 'Version restored into your draft. Publish to make it live.');
                    } catch (e: any) {
                      flash(false, e?.message || 'Failed');
                    }
                  }}
                />
              )}
            </div>
          </div>
          <div className={`${mobileView === 'preview' ? 'flex' : 'hidden'} min-w-0 flex-1 flex-col md:flex`}>
            <div className="flex items-center gap-2 border-b border-gray-200 bg-white px-3 py-1.5 text-xs text-gray-600">
              <FileText className="h-3.5 w-3.5" />
              <Select ariaLabel="Preview page" value={previewPath} onChange={setPreviewPath} opts={[...content.pages.map((p) => [p.kind === 'home' ? '/' : `/${p.slug}`, p.title] as [string, string]), ...(content.posts.length ? ([['/blog', 'Blog']] as Array<[string, string]>) : []), ...(previewPath.startsWith('/rooms/') || previewPath.startsWith('/blog/') ? ([[previewPath, previewPath]] as Array<[string, string]>) : [])]} />
            </div>
            <div className="min-h-0 flex-1">
              <Preview content={content} boot={boot} path={previewPath} device={device} onNavigate={setPreviewPath} siteSlug={site.slug} canonical={site.urls.canonical} />
            </div>
          </div>
        </div>
      </div>
    </MediaContext.Provider>
  );
}

// ------------------------------------------------------------------------------------------------ module

export function WebsiteBuilderModule() {
  const [boot, setBoot] = useState<WebsiteBootstrap | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setError('');
    websiteApi
      .load()
      .then((r) => {
        // Guard against an unexpected response shape so the page shows a retry instead of crashing.
        if (!r || !Array.isArray(r.templates) || !Array.isArray(r.rooms) || !r.hotel || !r.dns) throw new Error('Could not load the website builder.');
        if (r.site && (!r.site.draft || !Array.isArray(r.site.draft.pages))) throw new Error('Could not load your website. Please try again.');
        setBoot(r);
      })
      .catch((e) => setError(e?.message || 'Could not load the website builder.'));
  }, []);
  useEffect(load, [load]);

  if (error) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-center">
        <AlertTriangle className="mx-auto mb-2 h-6 w-6 text-amber-600" />
        <p className="text-sm font-semibold text-amber-900">{error}</p>
        <button type="button" onClick={load} className="mt-3 rounded-lg bg-[#3B2A1E] px-4 py-2 text-xs font-semibold text-white">Try again</button>
      </div>
    );
  }
  if (!boot) {
    return (
      <div className="flex h-64 items-center justify-center text-gray-500">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }
  if (!boot.site) {
    return <TemplateGallery boot={boot} onCreated={(site) => setBoot({ ...boot, site })} />;
  }
  return <Builder key={boot.site.hotelId} boot={boot} initialSite={boot.site} onSiteReplaced={(site) => setBoot({ ...boot, site })} />;
}

export default WebsiteBuilderModule;
