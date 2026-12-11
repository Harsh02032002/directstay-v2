import { authHeaders } from '../settings/profile/propertyAccount';

export interface PromoBanner {
  id: string;
  title: string;
  subtitle?: string;
  ctaLabel?: string;
  linkUrl?: string;
  imageUrl?: string;
  backgroundColor?: string;
  audience: 'app' | 'admin' | 'both';
  enabled: boolean;
  startAt?: string;
  endAt?: string;
  sortOrder?: number;
}

export interface ChatMessage {
  id: string;
  from: 'hotel' | 'agent' | 'system';
  name: string;
  text: string;
  at: string;
}

export interface SupportChat {
  id: string;
  hotelId: string;
  hotelName: string;
  userName: string;
  status: 'waiting' | 'active' | 'closed';
  assignedTo: string;
  createdAt: string;
  updatedAt: string;
  lastMessage: { from: string; text: string; at: string } | null;
  unreadForAgent: number;
  messages?: ChatMessage[];
  canReply?: boolean;
}

export interface HotelTheme {
  preset: string;
  primary: string;
  accent: string;
}

async function call<T = any>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: authHeaders(),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const type = res.headers.get('content-type') || '';
  const data: any = type.includes('application/json') ? await res.json() : null;
  if (!res.ok || !data?.success) throw new Error(data?.error || `Request failed (${res.status})`);
  return data as T;
}

export const platformApi = {
  activeBanners: (audience: 'app' | 'admin') => call<{ banners: PromoBanner[] }>('GET', `/api/platform/banners?audience=${audience}`),
  listBanners: () => call<{ banners: PromoBanner[] }>('GET', '/api/superadmin/banners'),
  saveBanner: (b: Partial<PromoBanner>) =>
    b.id
      ? call<{ banner: PromoBanner }>('PUT', `/api/superadmin/banners/${encodeURIComponent(b.id)}`, b)
      : call<{ banner: PromoBanner }>('POST', '/api/superadmin/banners', b),
  deleteBanner: (id: string) => call('DELETE', `/api/superadmin/banners/${encodeURIComponent(id)}`),

  getTheme: () => call<{ theme: HotelTheme; presets: Record<string, { primary: string; accent: string }> }>('GET', '/api/hotels/theme'),
  saveTheme: (t: Partial<HotelTheme>) => call<{ theme: HotelTheme }>('PUT', '/api/hotels/theme', t),

  askBot: (message: string) => call<{ answer: string; matched: boolean; suggestions: string[] }>('POST', '/api/support/bot', { message }),
  myChat: () => call<{ chat: SupportChat | null }>('GET', '/api/support/chat'),
  startChat: (message: string, hotelName: string, userName: string) =>
    call<{ chat: SupportChat }>('POST', '/api/support/chat', { message, hotelName, userName }),
  sendHotelMessage: (id: string, message: string, userName: string) =>
    call<{ chat: SupportChat }>('POST', `/api/support/chat/${encodeURIComponent(id)}/messages`, { message, userName }),
  closeMyChat: (id: string) => call('POST', `/api/support/chat/${encodeURIComponent(id)}/close`),

  agentChats: (status: 'open' | 'closed' | 'all') => call<{ chats: SupportChat[]; waiting: number }>('GET', `/api/superadmin/support/chats?status=${status}`),
  agentChat: (id: string) => call<{ chat: SupportChat }>('GET', `/api/superadmin/support/chats/${encodeURIComponent(id)}`),
  acceptChat: (id: string) => call<{ chat: SupportChat }>('POST', `/api/superadmin/support/chats/${encodeURIComponent(id)}/accept`),
  sendAgentMessage: (id: string, message: string) =>
    call<{ chat: SupportChat }>('POST', `/api/superadmin/support/chats/${encodeURIComponent(id)}/messages`, { message }),
  closeAgentChat: (id: string) => call('POST', `/api/superadmin/support/chats/${encodeURIComponent(id)}/close`),
};

/** Applies a hotel theme to /admin through CSS variables (`--ds-*` and the Tailwind luxury palette). */
export function applyHotelTheme(theme: HotelTheme | null) {
  const root = document.documentElement;
  const mix = (c: string, pct: number, other: 'white' | 'black') => `color-mix(in srgb, ${c} ${pct}%, ${other})`;
  const vars: Record<string, (t: HotelTheme) => string> = {
    '--ds-accent': (t) => t.accent,
    '--ds-accent-2': (t) => mix(t.accent, 85, 'white'),
    '--ds-accent-light': (t) => mix(t.accent, 55, 'white'),
    '--ds-accent-dark': (t) => mix(t.accent, 70, 'black'),
    '--ds-primary': (t) => t.primary,
    '--ds-primary-2': (t) => mix(t.primary, 80, 'black'),
    '--color-luxury-gold-200': (t) => mix(t.accent, 30, 'white'),
    '--color-luxury-gold-300': (t) => mix(t.accent, 60, 'white'),
    '--color-luxury-gold-400': (t) => t.accent,
    '--color-luxury-gold-500': (t) => t.accent,
    '--color-luxury-gold-600': (t) => mix(t.accent, 85, 'black'),
    '--color-luxury-gold-700': (t) => mix(t.accent, 70, 'black'),
    '--color-luxury-brown-800': (t) => mix(t.primary, 90, 'white'),
    '--color-luxury-brown-900': (t) => t.primary,
    '--color-luxury-brown-905': (t) => t.primary,
    '--color-luxury-brown-950': (t) => t.primary,
  };
  const isDefault = !theme || theme.preset === 'espresso';
  for (const [name, value] of Object.entries(vars)) {
    if (isDefault) root.style.removeProperty(name);
    else root.style.setProperty(name, value(theme as HotelTheme));
  }
}
