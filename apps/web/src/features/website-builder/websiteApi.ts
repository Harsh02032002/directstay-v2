import type { WebsiteContent } from '@directstay/shared/website/model';
import type { RoomCategoryInfo } from '@directstay/shared/website/render';
import { authHeaders } from '../settings/profile/propertyAccount';

export interface SiteDomain {
  host: string;
  status: 'pending' | 'verified' | 'error';
  token: string;
  isPrimary: boolean;
  addedAt: string;
  lastCheckedAt: string;
  verifiedAt: string;
  error: string;
}

export interface SiteMedia {
  url: string;
  size: number;
  name: string;
  at: string;
}

export interface SiteInfo {
  hotelId: string;
  slug: string;
  templateId: string;
  draft: WebsiteContent;
  version: number;
  published: boolean;
  publishedAt: string;
  publishedVersion: number;
  hasUnpublishedChanges: boolean;
  status: 'active' | 'suspended';
  suspendedReason: string;
  live: boolean;
  liveReason: string;
  media: SiteMedia[];
  storageUsedBytes: number;
  storageLimitBytes: number;
  domains: SiteDomain[];
  urls: { path: string; subdomain: string; subdomainEnabled: boolean; canonical: string };
  updatedAt: string;
}

export interface TemplateCard {
  id: string;
  name: string;
  description: string;
  bestFor: string;
  heroImage: string;
  theme: { primary: string; accent: string; background: string; text: string; headingFont: string; bodyFont: string };
}

export interface WebsiteBootstrap {
  site: SiteInfo | null;
  templates: TemplateCard[];
  rooms: RoomCategoryInfo[];
  hotel: Record<string, string>;
  suggestedSlug: string;
  dns: { cname: string; ips: string[]; rootDomain: string; customDomainsEnabled?: boolean };
  today: string;
}

export interface Revision {
  id: string;
  kind: 'publish' | 'save' | 'restore';
  by: string;
  at: string;
  version: number;
}

export interface SuperAdminSiteRow {
  hotelId: string;
  hotelName: string;
  city: string;
  hasSite: boolean;
  slug: string;
  templateId: string;
  published: boolean;
  publishedAt: string;
  status: string;
  suspendedReason: string;
  live: boolean;
  liveReason: string;
  builderEnabled: boolean | null;
  builderAllowed: boolean;
  storageUsedBytes: number;
  storageLimitBytes: number;
  storageLimitMb: number | null;
  domains: Array<{ host: string; status: string; isPrimary: boolean; error: string; lastCheckedAt: string }>;
  url: string;
  previewUrl: string;
}

export class ApiError extends Error {
  status: number;
  data: any;
  constructor(message: string, status: number, data: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function call<T = any>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, { method, headers: authHeaders(), body: body === undefined ? undefined : JSON.stringify(body) });
  const type = res.headers.get('content-type') || '';
  const data: any = type.includes('application/json') ? await res.json() : null;
  if (!res.ok || !data?.success) throw new ApiError(data?.error || `Request failed (${res.status})`, res.status, data);
  return data as T;
}

export const websiteApi = {
  load: () => call<WebsiteBootstrap & { success: true }>('GET', '/api/website'),
  slugAvailable: (slug: string) => call<{ available: boolean; slug?: string; error?: string }>('GET', `/api/website/slug-available?slug=${encodeURIComponent(slug)}`),
  create: (templateId: string, slug: string) => call<{ site: SiteInfo }>('POST', '/api/website/create', { templateId, slug }),
  saveDraft: (content: WebsiteContent, version: number, checkpoint = false) =>
    call<{ version: number; draft: WebsiteContent; updatedAt: string }>('PUT', '/api/website/draft', { content, version, checkpoint }),
  publish: () => call<{ site: SiteInfo }>('POST', '/api/website/publish'),
  unpublish: () => call<{ site: SiteInfo }>('POST', '/api/website/unpublish'),
  changeTemplate: (templateId: string, mode: 'theme' | 'replace') => call<{ version: number; draft: WebsiteContent; templateId: string }>('POST', '/api/website/template', { templateId, mode }),
  revisions: () => call<{ revisions: Revision[] }>('GET', '/api/website/revisions'),
  restore: (id: string) => call<{ version: number; draft: WebsiteContent }>('POST', `/api/website/revisions/${encodeURIComponent(id)}/restore`),
  upload: (dataUrl: string, name: string) => call<{ url: string; storageUsedBytes: number; storageLimitBytes: number }>('POST', '/api/website/media', { dataUrl, name }),
  deleteMedia: (url: string) => call<{ media: SiteMedia[]; storageUsedBytes: number }>('DELETE', '/api/website/media', { url }),
  setSlug: (slug: string) => call<{ slug: string; urls: SiteInfo['urls'] }>('PUT', '/api/website/slug', { slug }),
  addDomain: (host: string) => call<{ domains: SiteDomain[] }>('POST', '/api/website/domains', { host }),
  verifyDomain: (host: string) => call<{ verified: boolean; error: string; domains: SiteDomain[] }>('POST', '/api/website/domains/verify', { host }),
  setPrimary: (host: string) => call<{ domains: SiteDomain[]; urls: SiteInfo['urls'] }>('PUT', '/api/website/domains/primary', { host }),
  removeDomain: (host: string) => call<{ domains: SiteDomain[]; urls: SiteInfo['urls'] }>('DELETE', '/api/website/domains', { host }),

  saList: () => call<{ rows: SuperAdminSiteRow[]; platform: { disabledTemplates: string[]; defaultStorageMb: number; rootDomain: string; dnsTarget: string }; templates: Array<{ id: string; name: string; description: string; heroImage: string; enabled: boolean }> }>('GET', '/api/superadmin/websites'),
  saUpdate: (hotelId: string, body: Record<string, unknown>) => call('PUT', `/api/superadmin/websites/${encodeURIComponent(hotelId)}`, body),
  saPlatform: (body: { disabledTemplates?: string[]; defaultStorageMb?: number }) => call('PUT', '/api/superadmin/website-platform', body),
};

/** Reads an image file, shrinking large photos so uploads stay fast (max 1920px, JPEG/WEBP ~0.82). */
export function fileToDataUrl(file: File, maxSide = 1920): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!/^image\/(png|jpe?g|webp|gif)$/i.test(file.type)) return reject(new Error('Please choose a PNG, JPG, WEBP or GIF image.'));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the file.'));
    reader.onload = () => {
      const src = String(reader.result || '');
      if (/gif/i.test(file.type)) return resolve(src);
      const img = new Image();
      img.onerror = () => reject(new Error('This file is not a valid image.'));
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        if (scale >= 1 && file.size < 900_000) return resolve(src);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const g = canvas.getContext('2d');
        if (!g) return resolve(src);
        g.drawImage(img, 0, 0, canvas.width, canvas.height);
        const keepAlpha = /png/i.test(file.type);
        resolve(canvas.toDataURL(keepAlpha ? 'image/png' : 'image/jpeg', 0.82));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export const formatBytes = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
