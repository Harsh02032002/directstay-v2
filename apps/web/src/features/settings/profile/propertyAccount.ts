import React from 'react';

/**
 * Multi-property account helpers (server: apps/api/src/modules/hotels/propertyGroup.ts).
 * - fetchMyProperties: the properties of the signed-in account (approved + pending requests)
 * - requestNewProperty: sends a new property to the SuperAdmin for approval
 * - switchToProperty: moves the login to another approved property and reloads the app on it
 */

export type PropertySummary = {
  id: string;
  name: string;
  ownerName?: string;
  gstNumber?: string;
  phoneNumber?: string;
  emailAddress?: string;
  address?: string;
  logoUrl?: string;
  subscriptionPlan?: string;
  status: 'Approved' | 'Pending' | 'Rejected' | 'Suspended' | string;
  parentHotelId?: string;
  propertyRequestedAt?: string;
};

export type MyPropertiesResult = {
  properties: PropertySummary[];
  currentHotelId: string;
  canManage: boolean;
};

export type NewPropertyInput = {
  name: string;
  ownerName?: string;
  gstNumber?: string;
  phone: string;
  email?: string;
  address: string;
};

function readToken(): string {
  try {
    return (
      sessionStorage.getItem('pms_session_token') ||
      sessionStorage.getItem('pms_auth_token') ||
      localStorage.getItem('pms_session_token') ||
      localStorage.getItem('pms_auth_token') ||
      ''
    );
  } catch {
    return '';
  }
}

export function authHeaders(): Record<string, string> {
  const hotelId = (() => {
    try {
      return sessionStorage.getItem('pms_hotel_id') || localStorage.getItem('pms_hotel_id') || '';
    } catch {
      return '';
    }
  })();
  return {
    'Content-Type': 'application/json',
    'x-session-token': readToken(),
    ...(hotelId ? { 'x-hotel-id': hotelId } : {}),
  };
}

async function readJson(res: Response): Promise<any> {
  const type = res.headers.get('content-type') || '';
  return type.includes('application/json') ? res.json() : null;
}

export async function fetchMyProperties(): Promise<MyPropertiesResult> {
  const res = await fetch('/api/hotels/my-properties', { headers: authHeaders() });
  const data = await readJson(res);
  if (!res.ok || !data?.success) throw new Error(data?.error || 'Could not load your properties.');
  return {
    properties: Array.isArray(data.properties) ? data.properties : [],
    currentHotelId: String(data.currentHotelId || ''),
    canManage: Boolean(data.canManage),
  };
}

export async function requestNewProperty(input: NewPropertyInput): Promise<PropertySummary> {
  const res = await fetch('/api/hotels/property-request', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(input),
  });
  const data = await readJson(res);
  if (!res.ok || !data?.success) throw new Error(data?.error || 'Could not send the property request.');
  return data.property as PropertySummary;
}

/** Removes cached data of the previous hotel so the app boots clean on the new one. */
function clearHotelCaches() {
  for (const store of [localStorage, sessionStorage]) {
    try {
      const keys: string[] = [];
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i);
        if (k && (k.startsWith('GP_PMS_') || k.startsWith('pms_fast_snapshot_v2'))) keys.push(k);
      }
      keys.forEach((k) => store.removeItem(k));
    } catch {
      /* storage blocked: the server data still replaces it after boot */
    }
  }
}

/** Switches the login to `hotelId` (must be an approved property of the same account) and reloads the app. */
export async function switchToProperty(hotelId: string, reload: () => void = () => window.location.reload()): Promise<void> {
  const res = await fetch('/api/hotels/switch-property', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ hotelId }),
  });
  const data = await readJson(res);
  if (!res.ok || !data?.success || !data?.token) throw new Error(data?.error || 'Could not switch property.');

  clearHotelCaches();
  sessionStorage.setItem('pms_session_token', data.token);
  sessionStorage.setItem('pms_auth_token', data.token);
  sessionStorage.setItem('pms_hotel_id', data.hotelId);
  try {
    if (localStorage.getItem('pms_session_token') || localStorage.getItem('pms_auth_token')) {
      localStorage.setItem('pms_session_token', data.token);
      localStorage.setItem('pms_auth_token', data.token);
    }
    localStorage.setItem('pms_hotel_id', data.hotelId);
    if (data.hotel?.name) {
      const label = sessionStorage.getItem('pms_user') || localStorage.getItem('pms_user') || '';
      // "<Old Hotel> Admin" -> "<New Hotel> Admin" so the header names the right hotel
      if (/ Admin$/.test(label)) {
        const next = `${data.hotel.name} Admin`;
        sessionStorage.setItem('pms_user', next);
        if (localStorage.getItem('pms_user')) localStorage.setItem('pms_user', next);
      }
    }
  } catch {
    /* ignore */
  }
  reload();
}

/** Properties of the signed-in account for the hotel switcher; empty until loaded or when `enabled` is false. */
export function useMyProperties(enabled: boolean): MyPropertiesResult | null {
  const [result, setResult] = React.useState<MyPropertiesResult | null>(null);
  React.useEffect(() => {
    if (!enabled) {
      setResult(null);
      return;
    }
    let cancelled = false;
    fetchMyProperties()
      .then((r) => {
        if (!cancelled) setResult(r);
      })
      .catch(() => {
        if (!cancelled) setResult(null);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);
  return result;
}
