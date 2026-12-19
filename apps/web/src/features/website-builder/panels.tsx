import React, { useEffect, useState } from 'react';
import { CheckCircle2, Copy, Loader2, Plus, RefreshCw, RotateCcw, Star, Trash2, AlertTriangle, Globe2, ArrowLeft } from 'lucide-react';
import { FONT_CHOICES, newWebsiteId, slugify, type BlogPost, type WebsiteContent } from '@directstay/shared/website/model';
import { Field, ImageField, Label, RichText, Select, TextArea, TextInput, Toggle } from './fields';
import { formatBytes, websiteApi, type Revision, type SiteDomain, type SiteInfo, type TemplateCard } from './websiteApi';

type Upd = (fn: (c: WebsiteContent) => WebsiteContent, coalesceKey?: string) => void;
const card = 'rounded-xl border border-gray-200 bg-white p-3 space-y-3';
const h = 'text-sm font-bold text-gray-900';

// ------------------------------------------------------------------ Design (theme + template)

export function DesignPanel({ content, update, templates, onChangeTemplate }: { content: WebsiteContent; update: Upd; templates: TemplateCard[]; onChangeTemplate: (id: string, mode: 'theme' | 'replace') => void }) {
  const t = content.theme;
  const set = (patch: Partial<WebsiteContent['theme']>, key: string) => update((c) => ({ ...c, theme: { ...c.theme, ...patch } }), `theme.${key}`);
  const fonts = FONT_CHOICES.map((f) => [f, f] as [string, string]);
  const [pending, setPending] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      <div className={card}>
        <div className={h}>Colours</div>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ['primary', 'Main colour'],
              ['accent', 'Accent / buttons'],
              ['background', 'Page background'],
              ['text', 'Text'],
            ] as const
          ).map(([k, l]) => (
            <label key={k} className="flex items-center gap-2 rounded-lg border border-gray-200 px-2 py-1.5 text-xs text-gray-700">
              <input type="color" value={t[k]} onChange={(e) => set({ [k]: e.target.value } as any, k)} className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0" aria-label={l} />
              <span>{l}</span>
            </label>
          ))}
        </div>
      </div>
      <div className={card}>
        <div className={h}>Fonts</div>
        <div>
          <Label>Headings</Label>
          <Select value={t.headingFont} onChange={(v) => set({ headingFont: v }, 'hf')} opts={fonts} />
        </div>
        <div>
          <Label>Body text</Label>
          <Select value={t.bodyFont} onChange={(v) => set({ bodyFont: v }, 'bf')} opts={fonts} />
        </div>
      </div>
      <div className={card}>
        <div className={h}>Buttons & spacing</div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>Button style</Label>
            <Select value={t.buttonStyle} onChange={(v) => set({ buttonStyle: v as any }, 'bs')} opts={[['solid', 'Solid'], ['outline', 'Outline'], ['pill', 'Rounded pill']]} />
          </div>
          <div>
            <Label>Spacing</Label>
            <Select value={t.spacing} onChange={(v) => set({ spacing: v as any }, 'sp')} opts={[['compact', 'Compact'], ['normal', 'Normal'], ['airy', 'Airy']]} />
          </div>
        </div>
        <div>
          <Label>Corner roundness ({t.radius}px)</Label>
          <input type="range" min={0} max={28} value={t.radius} onChange={(e) => set({ radius: Number(e.target.value) }, 'r')} className="w-full" aria-label="Corner roundness" />
        </div>
      </div>
      <div className={card}>
        <div className={h}>Template</div>
        <p className="text-xs text-gray-500">Switch the look of your website. "Apply style" keeps your text and photos; "Start fresh" replaces all pages with the template (your current version stays in Versions).</p>
        <div className="grid grid-cols-2 gap-2">
          {templates.map((tp) => (
            <div key={tp.id} className={`overflow-hidden rounded-lg border ${content.templateId === tp.id ? 'border-[#C9A24A] ring-2 ring-[#C9A24A]/40' : 'border-gray-200'}`}>
              <div className="h-14" style={{ background: `linear-gradient(135deg, ${tp.theme.primary}, ${tp.theme.accent})` }} />
              <div className="p-2">
                <div className="text-xs font-bold text-gray-900">{tp.name}</div>
                {pending === tp.id ? (
                  <div className="mt-1 flex flex-col gap-1">
                    <button type="button" className="rounded bg-[#3B2A1E] px-2 py-1 text-[11px] font-semibold text-white" onClick={() => { onChangeTemplate(tp.id, 'theme'); setPending(null); }}>Apply style</button>
                    <button type="button" className="rounded border border-red-300 px-2 py-1 text-[11px] font-semibold text-red-700" onClick={() => { onChangeTemplate(tp.id, 'replace'); setPending(null); }}>Start fresh</button>
                  </div>
                ) : (
                  <button type="button" className="mt-1 text-[11px] font-semibold text-[#8B691E] underline" onClick={() => setPending(tp.id)}>
                    {content.templateId === tp.id ? 'Current' : 'Use this'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Settings

export function SettingsPanel({ content, update }: { content: WebsiteContent; update: Upd }) {
  const s = content.settings;
  const set = (patch: Partial<WebsiteContent['settings']>, key: string) => update((c) => ({ ...c, settings: { ...c.settings, ...patch } }), `settings.${key}`);
  const text = (k: keyof WebsiteContent['settings'], label: string, placeholder?: string) => (
    <div>
      <Label>{label}</Label>
      <TextInput ariaLabel={label} value={String(s[k] ?? '')} onChange={(v) => set({ [k]: v } as any, String(k))} placeholder={placeholder} />
    </div>
  );
  return (
    <div className="space-y-3">
      <div className={card}>
        <div className={h}>Hotel details</div>
        {text('hotelName', 'Hotel name')}
        {text('tagline', 'Tagline')}
        <div>
          <Label>Logo</Label>
          <ImageField value={s.logo} onChange={(v) => set({ logo: v }, 'logo')} />
        </div>
        <div>
          <Label help="Small square icon shown in the browser tab.">Favicon</Label>
          <ImageField value={s.favicon} onChange={(v) => set({ favicon: v }, 'fav')} />
        </div>
      </div>
      <div className={card}>
        <div className={h}>Contact</div>
        {text('phone', 'Phone')}
        {text('whatsapp', 'WhatsApp number')}
        {text('email', 'Email')}
        <div>
          <Label>Address</Label>
          <TextArea ariaLabel="Address" value={s.address} onChange={(v) => set({ address: v }, 'addr')} />
        </div>
        {text('mapQuery', 'Google Maps search text', 'Hotel name, city')}
      </div>
      <div className={card}>
        <div className={h}>Social media</div>
        {(['facebook', 'instagram', 'youtube', 'twitter', 'tripadvisor'] as const).map((k) => (
          <div key={k}>
            <Label>{k[0].toUpperCase() + k.slice(1)}</Label>
            <TextInput ariaLabel={k} value={s.social[k]} placeholder="https://" onChange={(v) => update((c) => ({ ...c, settings: { ...c.settings, social: { ...c.settings.social, [k]: v } } }), `social.${k}`)} />
          </div>
        ))}
      </div>
      <div className={card}>
        <div className={h}>Stay rules</div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>Check-in time</Label>
            <TextInput type="time" ariaLabel="Check-in time" value={s.checkInTime} onChange={(v) => set({ checkInTime: v }, 'cin')} />
          </div>
          <div>
            <Label>Check-out time</Label>
            <TextInput type="time" ariaLabel="Check-out time" value={s.checkOutTime} onChange={(v) => set({ checkOutTime: v }, 'cout')} />
          </div>
        </div>
        <div>
          <Label>Cancellation policy (shown while booking)</Label>
          <TextArea ariaLabel="Cancellation policy" rows={4} value={s.cancellationPolicy} onChange={(v) => set({ cancellationPolicy: v }, 'cancel')} />
        </div>
      </div>
      <div className={card}>
        <div className={h}>Booking & payment</div>
        <Toggle checked={s.payment.payAtHotel} onChange={(v) => update((c) => ({ ...c, settings: { ...c.settings, payment: { ...c.settings.payment, payAtHotel: v } } }))} label="Guests pay at the hotel" />
        <Toggle checked={s.payment.showUpi} onChange={(v) => update((c) => ({ ...c, settings: { ...c.settings, payment: { ...c.settings.payment, showUpi: v } } }))} label="Show UPI payment after booking" />
        {s.payment.showUpi ? (
          <div>
            <Label>UPI ID</Label>
            <TextInput ariaLabel="UPI ID" value={s.payment.upiId} placeholder="hotel@upi" onChange={(v) => update((c) => ({ ...c, settings: { ...c.settings, payment: { ...c.settings.payment, upiId: v } } }), 'upi')} />
          </div>
        ) : null}
        <div>
          <Label>Payment note</Label>
          <TextInput ariaLabel="Payment note" value={s.payment.note} onChange={(v) => update((c) => ({ ...c, settings: { ...c.settings, payment: { ...c.settings.payment, note: v } } }), 'pnote')} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>Currency</Label>
            <Select value={s.currency} onChange={(v) => set({ currency: v as any }, 'cur')} opts={[['INR', '₹ INR'], ['USD', '$ USD'], ['EUR', '€ EUR'], ['GBP', '£ GBP'], ['AED', 'AED']]} />
          </div>
          <div>
            <Label>Language</Label>
            <Select value={s.language} onChange={(v) => set({ language: v as any }, 'lang')} opts={[['en', 'English'], ['hi', 'हिन्दी']]} />
          </div>
        </div>
      </div>
      <div className={card}>
        <div className={h}>Footer, WhatsApp & cookies</div>
        <Toggle checked={s.whatsappButton.enabled} onChange={(v) => update((c) => ({ ...c, settings: { ...c.settings, whatsappButton: { ...c.settings.whatsappButton, enabled: v } } }))} label="Floating WhatsApp button" />
        <div>
          <Label>WhatsApp message</Label>
          <TextInput ariaLabel="WhatsApp message" value={s.whatsappButton.message} onChange={(v) => update((c) => ({ ...c, settings: { ...c.settings, whatsappButton: { ...c.settings.whatsappButton, message: v } } }), 'wamsg')} />
        </div>
        <Toggle checked={s.cookieNotice.enabled} onChange={(v) => update((c) => ({ ...c, settings: { ...c.settings, cookieNotice: { ...c.settings.cookieNotice, enabled: v } } }))} label="Cookie / privacy notice" />
        {s.cookieNotice.enabled ? (
          <div>
            <Label>Notice text</Label>
            <TextInput ariaLabel="Cookie notice" value={s.cookieNotice.text} onChange={(v) => update((c) => ({ ...c, settings: { ...c.settings, cookieNotice: { ...c.settings.cookieNotice, text: v } } }), 'cookie')} />
          </div>
        ) : null}
        {text('footerText', 'Footer text')}
      </div>
      <div className={card}>
        <div className={h}>Menu & footer links</div>
        <p className="text-[11px] text-gray-500">Pages are added to the menu and footer from each page's settings. Here you can add extra links: a page path like /dining, or any web address like a Google Maps or Instagram link.</p>
        <p className="text-[11px] text-gray-500">To make a dropdown menu, open a page's settings and choose "Show under menu item", or add sub-links to a link below.</p>
        <LinkListEditor title="Extra links in top menu" max={4} withChildren links={s.navLinks || []} onChange={(navLinks) => update((c) => ({ ...c, settings: { ...c.settings, navLinks } }), 'navLinks')} />
        <div className="space-y-2 border-t border-gray-100 pt-2">
          <div className="flex items-center justify-between">
            <Label>Footer columns (up to 3)</Label>
            <button type="button" disabled={(s.footerColumns || []).length >= 3} onClick={() => update((c) => ({ ...c, settings: { ...c.settings, footerColumns: [...(c.settings.footerColumns || []), { heading: '', links: [] }] } }), 'fcadd')} className="rounded px-1.5 py-0.5 text-xs font-semibold text-[#8B691E] hover:bg-amber-50 disabled:opacity-40">+ Column</button>
          </div>
          {(s.footerColumns || []).map((col, ci) => {
            const setCol = (patch: Partial<typeof col>) => update((c) => ({ ...c, settings: { ...c.settings, footerColumns: c.settings.footerColumns.map((x, j) => (j === ci ? { ...x, ...patch } : x)) } }), `fc.${ci}`);
            return (
              <div key={ci} className="space-y-2 rounded-lg bg-gray-50 p-2" data-footer-col={ci + 1}>
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <Label>Column {ci + 1} heading</Label>
                    <TextInput ariaLabel={`Footer column ${ci + 1} heading`} value={col.heading} placeholder="Quick links" onChange={(v) => setCol({ heading: v })} />
                  </div>
                  <button type="button" onClick={() => update((c) => ({ ...c, settings: { ...c.settings, footerColumns: c.settings.footerColumns.filter((_, j) => j !== ci) } }), 'fcdel')} className="rounded px-1.5 py-1 text-xs text-red-600 hover:bg-red-50">Remove column</button>
                </div>
                <LinkListEditor title={`Column ${ci + 1} links`} max={8} links={col.links} onChange={(links) => setCol({ links })} />
              </div>
            );
          })}
          <p className="text-[11px] text-gray-400">A column shows on the website once it has at least one link.</p>
        </div>
      </div>
      <div className={card}>
        <div className={h}>Announcement bar</div>
        <Toggle checked={s.announcement?.enabled ?? false} onChange={(v) => update((c) => ({ ...c, settings: { ...c.settings, announcement: { ...c.settings.announcement, enabled: v } } }))} label="Show a bar above the menu on every page" />
        {s.announcement?.enabled ? (
          <>
            <div>
              <Label>Message</Label>
              <TextInput ariaLabel="Announcement message" value={s.announcement.text} placeholder="Flat 10% off on direct bookings this winter" onChange={(v) => update((c) => ({ ...c, settings: { ...c.settings, announcement: { ...c.settings.announcement, text: v } } }), 'ann.t')} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Button text</Label>
                <TextInput ariaLabel="Announcement link text" value={s.announcement.linkLabel} placeholder="Book now" onChange={(v) => update((c) => ({ ...c, settings: { ...c.settings, announcement: { ...c.settings.announcement, linkLabel: v } } }), 'ann.l')} />
              </div>
              <div>
                <Label>Link</Label>
                <TextInput ariaLabel="Announcement link" value={s.announcement.url} placeholder="/offers or https://" onChange={(v) => update((c) => ({ ...c, settings: { ...c.settings, announcement: { ...c.settings.announcement, url: v.trim() } } }), 'ann.u')} />
              </div>
            </div>
            <div>
              <Label>Colour</Label>
              <Select value={s.announcement.style} onChange={(v) => update((c) => ({ ...c, settings: { ...c.settings, announcement: { ...c.settings.announcement, style: v as any } } }), 'ann.s')} opts={[['primary', 'Main colour'], ['accent', 'Accent colour'], ['dark', 'Black']]} />
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

type SiteLinkRow = { label: string; url: string; newTab: boolean; children?: SiteLinkRow[] };

function LinkListEditor({ title, max, links, onChange, withChildren = false }: { title: string; max: number; links: SiteLinkRow[]; onChange: (l: SiteLinkRow[]) => void; withChildren?: boolean }) {
  const setAt = (i: number, patch: Partial<SiteLinkRow>) => onChange(links.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const move = (i: number, d: number) => {
    const to = i + d;
    if (to < 0 || to >= links.length) return;
    const n = links.slice();
    [n[i], n[to]] = [n[to], n[i]];
    onChange(n);
  };
  return (
    <div className="space-y-2" data-link-editor={title}>
      <div className="flex items-center justify-between">
        <Label>{title}</Label>
        <button type="button" disabled={links.length >= max} onClick={() => onChange([...links, { label: '', url: '', newTab: false }])} className="rounded px-1.5 py-0.5 text-xs font-semibold text-[#8B691E] hover:bg-amber-50 disabled:opacity-40">+ Link</button>
      </div>
      {links.length === 0 ? <p className="text-[11px] text-gray-400">No links yet.</p> : null}
      {links.map((l, i) => (
        <div key={i} className="space-y-1 rounded-lg border border-gray-200 p-2">
          <div className="grid grid-cols-2 gap-1.5">
            <TextInput ariaLabel={`${title} label ${i + 1}`} value={l.label} placeholder="Label" onChange={(v) => setAt(i, { label: v })} />
            <TextInput ariaLabel={`${title} address ${i + 1}`} value={l.url} placeholder="/dining or https://" onChange={(v) => setAt(i, { url: v.trim(), newTab: /^https?:/i.test(v.trim()) ? true : l.newTab })} />
          </div>
          <div className="flex items-center justify-between gap-2">
            <Toggle checked={l.newTab} onChange={(v) => setAt(i, { newTab: v })} label="Open in new tab" />
            <div className="flex gap-1 text-xs">
              <button type="button" aria-label="Move link up" disabled={i === 0} onClick={() => move(i, -1)} className="rounded px-1 hover:bg-gray-100 disabled:opacity-30">↑</button>
              <button type="button" aria-label="Move link down" disabled={i === links.length - 1} onClick={() => move(i, 1)} className="rounded px-1 hover:bg-gray-100 disabled:opacity-30">↓</button>
              <button type="button" aria-label="Remove link" onClick={() => onChange(links.filter((_, j) => j !== i))} className="rounded px-1 text-red-600 hover:bg-red-50">Remove</button>
            </div>
          </div>
          {withChildren ? (
            <div className="border-l-2 border-amber-200 pl-2">
              <LinkListEditor title={`Dropdown under ${l.label || `link ${i + 1}`}`} max={6} links={l.children || []} onChange={(children) => setAt(i, { children })} />
              {(l.children || []).length ? <p className="text-[10px] text-gray-400">With sub-links, the address above is optional.</p> : null}
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ SEO

export function SeoPanel({ content, update }: { content: WebsiteContent; update: Upd }) {
  const s = content.seo;
  const set = (patch: Partial<WebsiteContent['seo']>, key: string) => update((c) => ({ ...c, seo: { ...c.seo, ...patch } }), `seo.${key}`);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  return (
    <div className="space-y-3">
      <div className={card}>
        <div className={h}>Search engines</div>
        <div>
          <Label help='Added after every page title, e.g. "Rooms | Hotel Raj Residency".'>Title suffix</Label>
          <TextInput ariaLabel="Title suffix" value={s.titleSuffix} onChange={(v) => set({ titleSuffix: v }, 'suf')} />
        </div>
        <div>
          <Label help={`${s.defaultDescription.length}/170 characters`}>Default description</Label>
          <TextArea ariaLabel="Default description" value={s.defaultDescription} onChange={(v) => set({ defaultDescription: v }, 'desc')} />
        </div>
        <div>
          <Label help="Shown when a page is shared on WhatsApp / Facebook.">Share image</Label>
          <ImageField value={s.defaultOgImage} onChange={(v) => set({ defaultOgImage: v }, 'og')} />
        </div>
        <Toggle checked={s.noindexSite} onChange={(v) => set({ noindexSite: v }, 'noidx')} label="Hide whole website from Google" />
      </div>
      <div className={card}>
        <div className={h}>Google tools</div>
        <div>
          <Label help="Starts with G-">Google Analytics ID</Label>
          <TextInput ariaLabel="Google Analytics ID" value={s.googleAnalyticsId} placeholder="G-XXXXXXX" onChange={(v) => set({ googleAnalyticsId: v.trim() }, 'ga')} />
        </div>
        <div>
          <Label help='From Search Console → HTML tag → the "content" value.'>Search Console verification</Label>
          <TextInput ariaLabel="Search Console verification" value={s.searchConsoleToken} onChange={(v) => set({ searchConsoleToken: v.trim() }, 'gsc')} />
        </div>
        <p className="text-[11px] text-gray-500">Sitemap and robots.txt are created automatically: add <code>/sitemap.xml</code> of your website in Search Console.</p>
      </div>
      <div className={card}>
        <div className={h}>Redirects (old links)</div>
        {s.redirects.map((r, i) => (
          <div key={i} className="flex items-center gap-2 text-xs">
            <code className="flex-1 truncate rounded bg-gray-100 px-2 py-1">{r.from}</code>→<code className="flex-1 truncate rounded bg-gray-100 px-2 py-1">{r.to}</code>
            <button type="button" aria-label="Remove redirect" className="text-red-600" onClick={() => update((c) => ({ ...c, seo: { ...c.seo, redirects: c.seo.redirects.filter((_, j) => j !== i) } }))}>
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        <div className="grid grid-cols-2 gap-2">
          <TextInput ariaLabel="Old path" value={from} onChange={setFrom} placeholder="/old-page" />
          <TextInput ariaLabel="New path" value={to} onChange={setTo} placeholder="/rooms-and-rates" />
        </div>
        <button
          type="button"
          disabled={!/^\/[a-z0-9\-._~/]+$/i.test(from) || !to}
          onClick={() => {
            update((c) => ({ ...c, seo: { ...c.seo, redirects: [...c.seo.redirects, { from: from.trim(), to: to.trim() }] } }));
            setFrom('');
            setTo('');
          }}
          className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 disabled:opacity-50"
        >
          Add redirect
        </button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Blog

export function BlogPanel({ content, update, onPreview }: { content: WebsiteContent; update: Upd; onPreview: (path: string) => void }) {
  const [editing, setEditing] = useState<string | null>(null);
  const post = content.posts.find((p) => p.id === editing) || null;
  const setPost = (patch: Partial<BlogPost>, key: string) => update((c) => ({ ...c, posts: c.posts.map((p) => (p.id === editing ? { ...p, ...patch } : p)) }), `post.${editing}.${key}`);
  if (post) {
    return (
      <div className="space-y-3">
        <button type="button" onClick={() => setEditing(null)} className="inline-flex items-center gap-1 text-xs font-semibold text-gray-600"><ArrowLeft className="h-3.5 w-3.5" /> All posts</button>
        <div className={card}>
          <div>
            <Label>Title</Label>
            <TextInput ariaLabel="Post title" value={post.title} onChange={(v) => setPost({ title: v }, 'title')} />
          </div>
          <div>
            <Label help="Web address of the post">URL slug</Label>
            <TextInput ariaLabel="Post slug" value={post.slug} onChange={(v) => setPost({ slug: slugify(v) }, 'slug')} />
          </div>
          <div>
            <Label>Short summary</Label>
            <TextArea ariaLabel="Summary" value={post.excerpt} onChange={(v) => setPost({ excerpt: v }, 'ex')} />
          </div>
          <div>
            <Label>Cover photo</Label>
            <ImageField value={post.coverImage} onChange={(v) => setPost({ coverImage: v }, 'cover')} />
          </div>
          <div>
            <Label>Cover photo description</Label>
            <TextInput ariaLabel="Cover alt" value={post.coverAlt} onChange={(v) => setPost({ coverAlt: v }, 'alt')} />
          </div>
          <div>
            <Label>Article</Label>
            <RichText value={post.body} onChange={(v) => setPost({ body: v }, 'body')} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label>Author</Label>
              <TextInput ariaLabel="Author" value={post.author} onChange={(v) => setPost({ author: v }, 'author')} />
            </div>
            <div>
              <Label>Date</Label>
              <TextInput type="date" ariaLabel="Date" value={post.publishedAt} onChange={(v) => setPost({ publishedAt: v }, 'date')} />
            </div>
          </div>
          <SeoFields seo={post.seo} onChange={(seo) => setPost({ seo }, 'seo')} />
          <Toggle checked={post.status === 'published'} onChange={(v) => setPost({ status: v ? 'published' : 'draft' }, 'st')} label="Show this post on the website" />
          <button type="button" className="text-xs font-semibold text-[#8B691E] underline" onClick={() => onPreview(`/blog/${post.slug}`)}>Preview post</button>
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => {
          const id = newWebsiteId('post');
          update((c) => ({
            ...c,
            posts: [
              { id, slug: `post-${c.posts.length + 1}`, title: 'New article', excerpt: '', coverImage: '', coverAlt: '', body: '<p>Write your article here.</p>', author: c.settings.hotelName, status: 'draft', publishedAt: new Date().toISOString().slice(0, 10), seo: { title: '', description: '', keyword: '', ogImage: '', noindex: false } },
              ...c.posts,
            ],
          }));
          setEditing(id);
        }}
        className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-[#3B2A1E] px-3 py-2 text-sm font-semibold text-white"
      >
        <Plus className="h-4 w-4" /> New blog post
      </button>
      {content.posts.length === 0 ? <p className="text-sm text-gray-500">Write about local places, festivals and travel tips: it brings guests from Google.</p> : null}
      {content.posts.map((p) => (
        <div key={p.id} className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2">
          <button type="button" className="flex-1 text-left" onClick={() => setEditing(p.id)}>
            <div className="text-sm font-semibold text-gray-900">{p.title}</div>
            <div className="text-[11px] text-gray-500">/blog/{p.slug} · {p.status === 'published' ? 'Visible' : 'Draft'}</div>
          </button>
          <button type="button" aria-label="Delete post" className="rounded p-1 text-red-600 hover:bg-red-50" onClick={() => window.confirm('Delete this post?') && update((c) => ({ ...c, posts: c.posts.filter((x) => x.id !== p.id) }))}>
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function SeoFields({ seo, onChange }: { seo: WebsiteContent['pages'][number]['seo']; onChange: (s: WebsiteContent['pages'][number]['seo']) => void }) {
  return (
    <div className="space-y-2 rounded-lg bg-gray-50 p-2">
      <div className="text-xs font-bold text-gray-700">Google (SEO)</div>
      <div>
        <Label help={`${seo.title.length}/70`}>SEO title</Label>
        <TextInput ariaLabel="SEO title" value={seo.title} onChange={(v) => onChange({ ...seo, title: v })} />
      </div>
      <div>
        <Label help={`${seo.description.length}/170`}>SEO description</Label>
        <TextArea ariaLabel="SEO description" value={seo.description} onChange={(v) => onChange({ ...seo, description: v })} />
      </div>
      <div>
        <Label>Focus keyword</Label>
        <TextInput ariaLabel="Focus keyword" value={seo.keyword} onChange={(v) => onChange({ ...seo, keyword: v })} />
      </div>
      <div>
        <Label>Share image</Label>
        <ImageField value={seo.ogImage} onChange={(v) => onChange({ ...seo, ogImage: v })} />
      </div>
      <Toggle checked={seo.noindex} onChange={(v) => onChange({ ...seo, noindex: v })} label="Hide from Google" />
    </div>
  );
}

// ------------------------------------------------------------------ Domains

export function DomainPanel({ site, dns, onSite }: { site: SiteInfo; dns: { cname: string; ips: string[]; rootDomain: string; customDomainsEnabled?: boolean }; onSite: (patch: Partial<SiteInfo>) => void }) {
  const [slug, setSlug] = useState(site.slug);
  const [host, setHost] = useState('');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => setSlug(site.slug), [site.slug]);
  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setMsg(null);
    try {
      await fn();
    } catch (e: any) {
      setMsg({ ok: false, text: e?.message || 'Failed' });
    } finally {
      setBusy('');
    }
  };
  const copy = (t: string) => navigator.clipboard?.writeText(t).catch(() => null);
  return (
    <div className="space-y-3">
      {msg ? <div className={`rounded-lg px-3 py-2 text-xs ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{msg.text}</div> : null}
      <div className={card}>
        <div className={h}>Free DirectStay address</div>
        <div className="flex items-center gap-2">
          <TextInput ariaLabel="Web address" value={slug} onChange={(v) => setSlug(v.toLowerCase().replace(/[^a-z0-9-]/g, ''))} />
          <button
            type="button"
            disabled={slug === site.slug || busy === 'slug'}
            onClick={() =>
              run('slug', async () => {
                const r = await websiteApi.setSlug(slug);
                onSite({ slug: r.slug, urls: r.urls });
                setMsg({ ok: true, text: 'Web address updated.' });
              })
            }
            className="rounded-lg bg-[#3B2A1E] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            Save
          </button>
        </div>
        <div className="space-y-1 text-xs text-gray-600">
          <div className="break-all">
            <a href={site.urls.path} target="_blank" rel="noreferrer" className="font-semibold text-[#8B691E] underline">{site.urls.path}</a>
          </div>
          <div className="break-all">
            {site.urls.subdomain} {site.urls.subdomainEnabled ? '' : <span className="text-gray-400">(activates when DirectStay turns on sub-domains)</span>}
          </div>
        </div>
      </div>
      <div className={card}>
        <div className={h}>Connect your own domain</div>
        <p className="text-xs text-gray-500">e.g. <code>www.myhotel.com</code>. Buy the domain from GoDaddy, Hostinger etc., then add the DNS records shown below.</p>
        {dns.customDomainsEnabled === false ? <p className="rounded-lg bg-amber-50 px-2 py-1.5 text-xs text-amber-800">Coming soon: DirectStay is setting up custom domains. Your free address works now.</p> : null}
        <div className={`flex items-center gap-2 ${dns.customDomainsEnabled === false ? 'pointer-events-none opacity-50' : ''}`}>
          <TextInput ariaLabel="Your domain" value={host} onChange={setHost} placeholder="www.myhotel.com" />
          <button
            type="button"
            disabled={!host || busy === 'add'}
            onClick={() =>
              run('add', async () => {
                const r = await websiteApi.addDomain(host);
                onSite({ domains: r.domains });
                setHost('');
              })
            }
            className="rounded-lg bg-[#3B2A1E] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            Add
          </button>
        </div>
      </div>
      {site.domains.map((d: SiteDomain) => (
        <div key={d.host} className={card}>
          <div className="flex items-center gap-2">
            <Globe2 className="h-4 w-4 text-gray-500" />
            <div className="flex-1 break-all text-sm font-bold text-gray-900">{d.host}</div>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${d.status === 'verified' ? 'bg-emerald-100 text-emerald-800' : d.status === 'error' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'}`}>
              {d.status === 'verified' ? (d.isPrimary ? 'Live · Primary' : 'Live') : d.status === 'error' ? 'Not connected' : 'Waiting for DNS'}
            </span>
          </div>
          {d.status !== 'verified' ? (
            <div className="space-y-2 text-xs">
              <p className="text-gray-600">Add these 2 records at your domain provider, wait 10–30 minutes, then press Check.</p>
              {[
                ['TXT', `_directstay.${d.host}`, d.token],
                d.host.split('.').length > 2 ? ['CNAME', d.host, dns.cname] : ['A', d.host, dns.ips[0] || `(same IP as ${dns.cname})`],
              ].map(([type, name, value]) => (
                <div key={type} className="rounded-lg bg-gray-50 p-2 font-mono text-[11px]">
                  <div className="flex items-center justify-between"><span className="font-bold">{type}</span><button type="button" onClick={() => copy(value)} className="inline-flex items-center gap-1 text-gray-500"><Copy className="h-3 w-3" />copy</button></div>
                  <div className="break-all">Name: {name}</div>
                  <div className="break-all">Value: {value}</div>
                </div>
              ))}
              {d.error ? <div className="flex gap-1 rounded bg-red-50 p-2 text-red-700"><AlertTriangle className="h-3.5 w-3.5 shrink-0" />{d.error}</div> : null}
            </div>
          ) : (
            <p className="text-xs text-gray-600">Secure HTTPS (SSL) is issued automatically on the first visit. {d.isPrimary ? 'Your other addresses forward here.' : ''}</p>
          )}
          <div className="flex flex-wrap gap-2">
            {d.status !== 'verified' ? (
              <button
                type="button"
                disabled={busy === d.host}
                onClick={() =>
                  run(d.host, async () => {
                    const r = await websiteApi.verifyDomain(d.host);
                    onSite({ domains: r.domains });
                    setMsg(r.verified ? { ok: true, text: `${d.host} is connected!` } : { ok: false, text: r.error });
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg bg-[#3B2A1E] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
              >
                {busy === d.host ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Check
              </button>
            ) : !d.isPrimary ? (
              <button type="button" onClick={() => run(d.host, async () => { const r = await websiteApi.setPrimary(d.host); onSite({ domains: r.domains, urls: r.urls }); })} className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700">
                <Star className="h-3.5 w-3.5" /> Make primary
              </button>
            ) : null}
            <button
              type="button"
              onClick={() =>
                window.confirm(`Disconnect ${d.host}? Visitors on this domain will no longer see your website.`) &&
                run(d.host, async () => {
                  const r = await websiteApi.removeDomain(d.host);
                  onSite({ domains: r.domains, urls: r.urls });
                })
              }
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              Disconnect
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ Versions & media

export function VersionsPanel({ onRestore, version }: { onRestore: (id: string) => Promise<void>; version: number }) {
  const [revs, setRevs] = useState<Revision[] | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    websiteApi.revisions().then((r) => setRevs(r.revisions)).catch((e) => setErr(e.message));
  }, [version]);
  if (err) return <p className="text-sm text-red-600">{err}</p>;
  if (!revs) return <Loader2 className="h-5 w-5 animate-spin text-gray-400" />;
  return (
    <div className="space-y-2">
      <p className="text-xs text-gray-500">The last 30 versions are kept. Restoring puts that version in your draft; publish to make it live.</p>
      {revs.map((r) => (
        <div key={r.id} className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2">
          <div className="flex-1">
            <div className="text-sm font-semibold text-gray-900">
              {r.kind === 'publish' ? <CheckCircle2 className="mr-1 inline h-3.5 w-3.5 text-emerald-600" /> : null}
              {r.kind === 'publish' ? 'Published' : r.kind === 'restore' ? 'Restored' : 'Saved'}
            </div>
            <div className="text-[11px] text-gray-500">{new Date(r.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })} · {r.by}</div>
          </div>
          <button type="button" onClick={() => window.confirm('Restore this version into your draft?') && onRestore(r.id)} className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-2 py-1 text-xs font-semibold text-gray-700">
            <RotateCcw className="h-3.5 w-3.5" /> Restore
          </button>
        </div>
      ))}
    </div>
  );
}

export function MediaPanel({ site, onDelete }: { site: SiteInfo; onDelete: (url: string) => void }) {
  const pct = Math.min(100, Math.round((site.storageUsedBytes / Math.max(1, site.storageLimitBytes)) * 100));
  return (
    <div className="space-y-3">
      <div className={card}>
        <div className="flex justify-between text-xs text-gray-600"><span>Storage</span><span>{formatBytes(site.storageUsedBytes)} / {formatBytes(site.storageLimitBytes)}</span></div>
        <div className="h-2 overflow-hidden rounded-full bg-gray-100"><div className={`h-full ${pct > 90 ? 'bg-red-500' : 'bg-emerald-500'}`} style={{ width: `${pct}%` }} /></div>
        <div>
          <Label>Upload a photo</Label>
          <ImageField value="" onChange={() => {}} />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {site.media.map((m) => (
          <div key={m.url} className="group relative aspect-square overflow-hidden rounded-lg border border-gray-200">
            <img src={m.url} alt={m.name} className="h-full w-full object-cover" loading="lazy" />
            <button type="button" aria-label="Delete photo" onClick={() => onDelete(m.url)} className="absolute right-1 top-1 rounded bg-white/90 p-1 text-red-600 shadow"><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

export { Field };
