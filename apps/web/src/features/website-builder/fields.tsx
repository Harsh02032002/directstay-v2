import React, { useEffect, useRef, useState } from 'react';
import { Bold, ImagePlus, Italic, Link2, List, ListOrdered, Heading2, Trash2, ChevronUp, ChevronDown, Plus, Upload, X, Loader2 } from 'lucide-react';
import type { SectionType, WebsiteSection } from '@directstay/shared/website/model';
import { fileToDataUrl, websiteApi, type SiteMedia } from './websiteApi';

export type FieldSpec = {
  k: string;
  label: string;
  t: 'text' | 'textarea' | 'rich' | 'image' | 'link' | 'number' | 'select' | 'toggle' | 'list';
  opts?: Array<[string, string]>;
  min?: number;
  max?: number;
  help?: string;
  placeholder?: string;
  item?: FieldSpec[];
  itemLabel?: string;
};

const E: FieldSpec = { k: 'eyebrow', label: 'Small label above heading', t: 'text', placeholder: 'e.g., BOOK DIRECT PRIVILEGES' };
const H: FieldSpec = { k: 'heading', label: 'Heading', t: 'text' };

export const SECTION_FIELDS: Record<SectionType, FieldSpec[]> = {
  hero: [
    E,
    H,
    { k: 'subheading', label: 'Sub-heading', t: 'textarea' },
    { k: 'image', label: 'Background photo', t: 'image' },
    { k: 'imageAlt', label: 'Photo description (alt text)', t: 'text', help: 'Helps Google and visually impaired visitors.' },
    { k: 'ctaLabel', label: 'Button text', t: 'text' },
    { k: 'ctaHref', label: 'Button link', t: 'link', placeholder: '#book or /contact' },
    { k: 'overlay', label: 'Photo darkness (%)', t: 'number', min: 0, max: 85 },
    { k: 'height', label: 'Banner height', t: 'select', opts: [['md', 'Medium'], ['lg', 'Large'], ['full', 'Full screen']] },
    { k: 'showBookingBar', label: 'Show booking search on the banner', t: 'toggle' },
  ],
  booking: [E, H, { k: 'note', label: 'Note under the search', t: 'text' }],
  about: [
    E,
    H,
    { k: 'body', label: 'Text', t: 'rich' },
    { k: 'image', label: 'Photo', t: 'image' },
    { k: 'imageAlt', label: 'Photo description (alt text)', t: 'text' },
    { k: 'imagePosition', label: 'Photo position', t: 'select', opts: [['right', 'Right'], ['left', 'Left']] },
  ],
  restaurant: [
    E,
    H,
    { k: 'body', label: 'Text', t: 'rich' },
    { k: 'timings', label: 'Timings', t: 'text', placeholder: '7:00 AM – 10:30 PM' },
    { k: 'menuLink', label: 'Menu link', t: 'link' },
    { k: 'image', label: 'Photo', t: 'image' },
    { k: 'imageAlt', label: 'Photo description (alt text)', t: 'text' },
    { k: 'imagePosition', label: 'Photo position', t: 'select', opts: [['right', 'Right'], ['left', 'Left']] },
  ],
  rooms: [
    E,
    H,
    { k: 'intro', label: 'Intro text', t: 'textarea' },
    { k: 'showRates', label: 'Show "from ₹" rates', t: 'toggle' },
    { k: 'layout', label: 'Layout', t: 'select', opts: [['grid', 'Grid'], ['list', 'List']] },
  ],
  amenities: [
    E,
    H,
    { k: 'intro', label: 'Intro text', t: 'textarea' },
    { k: 'items', label: 'Facilities', t: 'list', itemLabel: 'Facility', item: [{ k: 'icon', label: 'Icon (emoji)', t: 'text' }, { k: 'label', label: 'Name', t: 'text' }] },
  ],
  gallery: [
    E,
    H,
    { k: 'columns', label: 'Columns', t: 'number', min: 2, max: 4 },
    { k: 'images', label: 'Photos', t: 'list', itemLabel: 'Photo', item: [{ k: 'src', label: 'Photo', t: 'image' }, { k: 'alt', label: 'Description (alt text)', t: 'text' }] },
  ],
  offers: [
    E,
    H,
    {
      k: 'items',
      label: 'Offers & packages',
      t: 'list',
      itemLabel: 'Offer',
      item: [
        { k: 'title', label: 'Title', t: 'text' },
        { k: 'description', label: 'Description', t: 'textarea' },
        { k: 'price', label: 'Price', t: 'text', placeholder: '₹4,999 / couple' },
        { k: 'validTill', label: 'Valid till', t: 'text' },
        { k: 'image', label: 'Photo', t: 'image' },
        { k: 'ctaLabel', label: 'Button text', t: 'text' },
      ],
    },
  ],
  attractions: [
    E,
    H,
    {
      k: 'items',
      label: 'Places nearby',
      t: 'list',
      itemLabel: 'Place',
      item: [
        { k: 'name', label: 'Name', t: 'text' },
        { k: 'distance', label: 'Distance', t: 'text', placeholder: '2 km' },
        { k: 'description', label: 'Description', t: 'textarea' },
        { k: 'image', label: 'Photo', t: 'image' },
      ],
    },
  ],
  map: [
    E,
    H,
    { k: 'address', label: 'Address shown', t: 'textarea' },
    { k: 'query', label: 'Google Maps search text', t: 'text', help: 'Hotel name and city, e.g. "Hotel Raj Residency Bhatapara".' },
    { k: 'height', label: 'Map height (px)', t: 'number', min: 220, max: 600 },
  ],
  reviews: [
    E,
    H,
    {
      k: 'items',
      label: 'Reviews',
      t: 'list',
      itemLabel: 'Review',
      item: [
        { k: 'name', label: 'Guest name', t: 'text' },
        { k: 'rating', label: 'Stars (1–5)', t: 'number', min: 1, max: 5 },
        { k: 'text', label: 'Review', t: 'textarea' },
        { k: 'source', label: 'Source', t: 'text', placeholder: 'Google' },
      ],
    },
  ],
  contact: [
    E,
    H,
    { k: 'intro', label: 'Intro text', t: 'textarea' },
    { k: 'showDetails', label: 'Show phone, email & address', t: 'toggle' },
    { k: 'showForm', label: 'Show enquiry form', t: 'toggle' },
  ],
  text: [E, H, { k: 'body', label: 'Text', t: 'rich' }],
  cta: [E, H, { k: 'text', label: 'Text', t: 'textarea' }, { k: 'ctaLabel', label: 'Button text', t: 'text' }, { k: 'ctaHref', label: 'Button link', t: 'link' }],
  blogList: [E, H, { k: 'count', label: 'Number of posts', t: 'number', min: 1, max: 12 }],
};

export const SECTION_DEFAULTS: Record<SectionType, Record<string, any>> = {
  hero: { heading: 'Welcome', subheading: '', image: '', imageAlt: '', ctaLabel: 'Book now', ctaHref: '#book', overlay: 45, height: 'lg', showBookingBar: true },
  booking: { heading: 'Check availability', note: 'Best rate when you book direct.' },
  about: { heading: 'About us', body: '<p>Tell guests about your hotel.</p>', image: '', imageAlt: '', imagePosition: 'right' },
  restaurant: { heading: 'Our restaurant', body: '<p>Describe your food.</p>', timings: '', menuLink: '', image: '', imageAlt: '', imagePosition: 'left' },
  rooms: { heading: 'Our rooms', intro: '', showRates: true, layout: 'grid' },
  amenities: { heading: 'Facilities', intro: '', items: [{ icon: '📶', label: 'Free Wi-Fi' }, { icon: '🅿️', label: 'Parking' }] },
  gallery: { heading: 'Gallery', columns: 3, images: [] },
  offers: { heading: 'Offers & packages', items: [{ title: 'Weekend getaway', description: '2 nights with breakfast.', price: '', validTill: '', image: '', ctaLabel: 'Book now' }] },
  attractions: { heading: 'Places to visit', items: [{ name: 'Nearby attraction', distance: '2 km', description: '', image: '' }] },
  map: { heading: 'How to reach us', address: '', query: '', height: 360 },
  reviews: { heading: 'What our guests say', items: [{ name: 'Guest', rating: 5, text: 'Lovely stay!', source: 'Google' }] },
  contact: { heading: 'Contact us', intro: '', showForm: true, showDetails: true },
  text: { heading: '', body: '<p>Write something here.</p>' },
  cta: { heading: 'Ready to book?', text: 'Best price guaranteed when you book direct.', ctaLabel: 'Book now', ctaHref: '#book' },
  blogList: { heading: 'From our blog', count: 3 },
};

// ------------------------------------------------------------------------------------ small inputs

const inputCls = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-[#C9A24A] focus:outline-none focus:ring-2 focus:ring-[#C9A24A]/30';

export function Label({ children, help }: { children: React.ReactNode; help?: string }) {
  return (
    <div className="mb-1">
      <div className="text-xs font-semibold text-gray-700">{children}</div>
      {help ? <div className="text-[11px] text-gray-500">{help}</div> : null}
    </div>
  );
}

export function TextInput(props: { value: string; onChange: (v: string) => void; placeholder?: string; maxLength?: number; type?: string; ariaLabel?: string }) {
  return (
    <input
      type={props.type || 'text'}
      aria-label={props.ariaLabel}
      className={inputCls}
      value={props.value ?? ''}
      maxLength={props.maxLength}
      placeholder={props.placeholder}
      onChange={(e) => props.onChange(e.target.value)}
    />
  );
}

export function TextArea(props: { value: string; onChange: (v: string) => void; rows?: number; placeholder?: string; ariaLabel?: string }) {
  return <textarea aria-label={props.ariaLabel} className={inputCls} rows={props.rows || 3} value={props.value ?? ''} placeholder={props.placeholder} onChange={(e) => props.onChange(e.target.value)} />;
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm">
      <span className="text-gray-800">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-5 w-9 shrink-0 rounded-full transition ${checked ? 'bg-emerald-500' : 'bg-gray-300'}`}
      >
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${checked ? 'left-[18px]' : 'left-0.5'}`} />
      </button>
    </label>
  );
}

export function Select({ value, onChange, opts, ariaLabel }: { value: string; onChange: (v: string) => void; opts: Array<[string, string]>; ariaLabel?: string }) {
  return (
    <select aria-label={ariaLabel} className={inputCls} value={value} onChange={(e) => onChange(e.target.value)}>
      {opts.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  );
}

/** Small rich-text editor (bold, italic, heading, lists, link). The server keeps only safe tags. */
export function RichText({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef(value);
  useEffect(() => {
    if (ref.current && value !== last.current) {
      ref.current.innerHTML = value || '';
      last.current = value;
    }
  }, [value]);
  useEffect(() => {
    if (ref.current) ref.current.innerHTML = value || '';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const emit = () => {
    const html = ref.current?.innerHTML || '';
    last.current = html;
    onChange(html);
  };
  const cmd = (c: string, arg?: string) => {
    ref.current?.focus();
    document.execCommand(c, false, arg);
    emit();
  };
  const btn = 'rounded p-1.5 text-gray-600 hover:bg-gray-100';
  return (
    <div className="rounded-lg border border-gray-300 bg-white focus-within:border-[#C9A24A]">
      <div className="flex flex-wrap gap-0.5 border-b border-gray-200 px-1 py-1">
        <button type="button" className={btn} title="Bold" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('bold')}><Bold className="h-4 w-4" /></button>
        <button type="button" className={btn} title="Italic" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('italic')}><Italic className="h-4 w-4" /></button>
        <button type="button" className={btn} title="Heading" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('formatBlock', 'h3')}><Heading2 className="h-4 w-4" /></button>
        <button type="button" className={btn} title="Bullet list" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('insertUnorderedList')}><List className="h-4 w-4" /></button>
        <button type="button" className={btn} title="Numbered list" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('insertOrderedList')}><ListOrdered className="h-4 w-4" /></button>
        <button
          type="button"
          className={btn}
          title="Link"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            const url = window.prompt('Link (https://…, /page, tel:, mailto:)');
            if (url) cmd('createLink', url);
          }}
        >
          <Link2 className="h-4 w-4" />
        </button>
        <button type="button" className={`${btn} text-xs`} title="Normal text" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('formatBlock', 'p')}>¶</button>
      </div>
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        className="prose-sm min-h-[110px] px-3 py-2 text-sm text-gray-900 focus:outline-none [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&_a]:text-blue-700 [&_a]:underline"
        onInput={emit}
        onBlur={emit}
      />
    </div>
  );
}

// ------------------------------------------------------------------------------------ images

export type MediaCtx = {
  media: SiteMedia[];
  roomImages: string[];
  onUploaded: (url: string, name: string, size: number, used: number) => void;
  onError: (msg: string) => void;
};

export const MediaContext = React.createContext<MediaCtx>({ media: [], roomImages: [], onUploaded: () => {}, onError: () => {} });

export function ImageField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ctx = React.useContext(MediaContext);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const upload = async (f: File) => {
    setBusy(true);
    try {
      const dataUrl = await fileToDataUrl(f);
      const r = await websiteApi.upload(dataUrl, f.name);
      ctx.onUploaded(r.url, f.name, Math.floor((dataUrl.length * 3) / 4), r.storageUsedBytes);
      onChange(r.url);
    } catch (e: any) {
      ctx.onError(e?.message || 'Upload failed.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <div className="flex items-center gap-3">
        <div className="flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
          {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-5 w-5 text-gray-400" />}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1 rounded-lg bg-[#3B2A1E] px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60">
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />} Upload
          </button>
          <button type="button" onClick={() => setOpen(true)} className="rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs font-semibold text-gray-700">Library</button>
          {value ? (
            <button type="button" onClick={() => onChange('')} className="rounded-lg px-2 py-1.5 text-xs text-red-600 hover:bg-red-50">Remove</button>
          ) : null}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void upload(f);
          }}
        />
      </div>
      {open ? (
        <MediaPicker
          onClose={() => setOpen(false)}
          onPick={(u) => {
            onChange(u);
            setOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}

export function MediaPicker({ onPick, onClose }: { onPick: (url: string) => void; onClose: () => void }) {
  const ctx = React.useContext(MediaContext);
  const groups: Array<[string, string[]]> = [
    ['Your uploads', ctx.media.map((m) => m.url)],
    ['Room photos from PMS', ctx.roomImages],
  ];
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="max-h-[80vh] w-full max-w-2xl overflow-auto rounded-2xl bg-white p-4" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-bold text-gray-900">Choose a photo</h3>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-gray-100" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        {groups.map(([title, urls]) => (
          <div key={title} className="mb-4">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">{title}</div>
            {urls.length ? (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {urls.map((u) => (
                  <button type="button" key={u} onClick={() => onPick(u)} className="aspect-[4/3] overflow-hidden rounded-lg border border-gray-200 hover:ring-2 hover:ring-[#C9A24A]">
                    <img src={u} alt="" className="h-full w-full object-cover" loading="lazy" />
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500">Nothing here yet.</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------------------ generic field renderer

export function Field({ spec, value, onChange }: { spec: FieldSpec; value: any; onChange: (v: any) => void }) {
  switch (spec.t) {
    case 'text':
    case 'link':
      return (
        <div>
          <Label help={spec.help}>{spec.label}</Label>
          <TextInput ariaLabel={spec.label} value={String(value ?? '')} onChange={onChange} placeholder={spec.placeholder} />
        </div>
      );
    case 'textarea':
      return (
        <div>
          <Label help={spec.help}>{spec.label}</Label>
          <TextArea ariaLabel={spec.label} value={String(value ?? '')} onChange={onChange} placeholder={spec.placeholder} />
        </div>
      );
    case 'rich':
      return (
        <div>
          <Label help={spec.help}>{spec.label}</Label>
          <RichText value={String(value ?? '')} onChange={onChange} />
        </div>
      );
    case 'image':
      return (
        <div>
          <Label help={spec.help}>{spec.label}</Label>
          <ImageField value={String(value ?? '')} onChange={onChange} />
        </div>
      );
    case 'number':
      return (
        <div>
          <Label help={spec.help}>{spec.label}</Label>
          <input
            type="number"
            aria-label={spec.label}
            className={inputCls}
            min={spec.min}
            max={spec.max}
            value={value ?? ''}
            onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
          />
        </div>
      );
    case 'select':
      return (
        <div>
          <Label help={spec.help}>{spec.label}</Label>
          <Select ariaLabel={spec.label} value={String(value ?? '')} onChange={onChange} opts={spec.opts || []} />
        </div>
      );
    case 'toggle':
      return <Toggle checked={Boolean(value)} onChange={onChange} label={spec.label} />;
    case 'list':
      return <ListField spec={spec} value={Array.isArray(value) ? value : []} onChange={onChange} />;
  }
}

function ListField({ spec, value, onChange }: { spec: FieldSpec; value: any[]; onChange: (v: any[]) => void }) {
  const [open, setOpen] = useState<number | null>(value.length ? 0 : null);
  const blank = () => Object.fromEntries((spec.item || []).map((f) => [f.k, f.t === 'number' ? (f.min ?? 0) || 5 : '']));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= value.length) return;
    const next = value.slice();
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
    setOpen(j);
  };
  const titleOf = (it: any) => String(it?.[spec.item?.find((f) => f.t === 'text')?.k || ''] || it?.alt || '').trim();
  return (
    <div>
      <Label>{spec.label}</Label>
      <div className="space-y-2">
        {value.map((it, i) => (
          <div key={i} className="rounded-lg border border-gray-200 bg-gray-50">
            <div className="flex items-center gap-1 px-2 py-1.5">
              <button type="button" className="flex-1 truncate text-left text-sm font-medium text-gray-800" onClick={() => setOpen(open === i ? null : i)}>
                {spec.item?.some((f) => f.t === 'image') && it?.src ? <img src={it.src} alt="" className="mr-2 inline h-6 w-8 rounded object-cover align-middle" /> : null}
                {titleOf(it) || `${spec.itemLabel || 'Item'} ${i + 1}`}
              </button>
              <button type="button" aria-label="Move up" className="rounded p-1 hover:bg-gray-200" onClick={() => move(i, -1)}><ChevronUp className="h-4 w-4" /></button>
              <button type="button" aria-label="Move down" className="rounded p-1 hover:bg-gray-200" onClick={() => move(i, 1)}><ChevronDown className="h-4 w-4" /></button>
              <button type="button" aria-label="Remove" className="rounded p-1 text-red-600 hover:bg-red-50" onClick={() => onChange(value.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></button>
            </div>
            {open === i ? (
              <div className="space-y-3 border-t border-gray-200 bg-white p-3">
                {(spec.item || []).map((f) => (
                  <Field key={f.k} spec={f} value={it?.[f.k]} onChange={(v) => onChange(value.map((x, j) => (j === i ? { ...x, [f.k]: v } : x)))} />
                ))}
              </div>
            ) : null}
          </div>
        ))}
        <button
          type="button"
          onClick={() => {
            onChange([...value, blank()]);
            setOpen(value.length);
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-dashed border-gray-400 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
        >
          <Plus className="h-3.5 w-3.5" /> Add {String(spec.itemLabel || 'item').toLowerCase()}
        </button>
      </div>
    </div>
  );
}

export function SectionStyleFields({ section, onChange }: { section: WebsiteSection; onChange: (s: WebsiteSection['style']) => void }) {
  const st = section.style;
  return (
    <div className="space-y-3">
      <div>
        <Label>Background</Label>
        <Select value={st.background} onChange={(v) => onChange({ ...st, background: v as any })} opts={[['default', 'Default'], ['muted', 'Light tint'], ['primary', 'Brand colour'], ['dark', 'Dark']]} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label>Spacing</Label>
          <Select value={st.paddingY} onChange={(v) => onChange({ ...st, paddingY: v as any })} opts={[['sm', 'Small'], ['md', 'Medium'], ['lg', 'Large']]} />
        </div>
        <div>
          <Label>Alignment</Label>
          <Select value={st.align} onChange={(v) => onChange({ ...st, align: v as any })} opts={[['left', 'Left'], ['center', 'Centre']]} />
        </div>
      </div>
      <Toggle checked={st.hideOnMobile} onChange={(v) => onChange({ ...st, hideOnMobile: v })} label="Hide on mobile phones" />
    </div>
  );
}
