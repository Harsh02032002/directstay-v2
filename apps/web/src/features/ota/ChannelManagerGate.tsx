import React, { useCallback, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, Clock, Lock, Radio, Send } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';
import { useOptionalAppShell } from '../../app/app-shell/context';

/**
 * Channel Manager access in hotel /admin:
 *  - plan without Channel Manager -> buy card (₹12,000 incl. GST, UPI QR + UTR, SuperAdmin verifies);
 *  - Channel Manager active -> property details form (once), then the Channel Manager screens.
 * SuperAdmin always sees the Channel Manager screens.
 */

interface CmStatus {
  hasChannelManager: boolean;
  pricing: { totalAmount: number; baseAmount: number; gstRate: number; gstAmount: number };
  pendingRequest: { id: string; utrNumber: string; date: string; totalAmount: number } | null;
  details: any | null;
}

const PROPERTY_TYPES = ['Hotel', 'Resort', 'Homestay', 'Guest House', 'Villa', 'Hostel', 'Apartment', 'Lodge'];
const MEAL_PLANS = ['EP', 'CP', 'MAP', 'AP'];
const OTA_NAMES = ['Booking.com', 'Agoda', 'MakeMyTrip', 'Goibibo', 'Expedia', 'Airbnb', 'Trip.com', 'Cleartrip', 'Yatra', 'Hostelworld', 'Google Hotels', 'Tripadvisor'];

const headers = (hotelId: string) => ({
  'Content-Type': 'application/json',
  'x-session-token': sessionStorage.getItem('pms_session_token') || localStorage.getItem('pms_session_token') || '',
  'x-user-role': sessionStorage.getItem('pms_role') || '',
  'x-hotel-id': hotelId,
});

const inr = (n: number) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const inputCls = 'w-full rounded-xl border border-luxury-brown-200 px-3 py-2 text-sm bg-white';
const labelCls = 'block text-xs font-bold text-luxury-brown-700 mb-1';

export const ChannelManagerGate: React.FC<{
  currentRole?: string;
  hotelId?: string;
  rooms: { category?: string; hotelId?: string }[];
  children: React.ReactNode;
}> = ({ currentRole, hotelId = '', rooms, children }) => {
  const shellCtx = useOptionalAppShell();
  const isSuperAdmin = currentRole === 'SuperAdmin';
  const [status, setStatus] = useState<CmStatus | null>(null);
  const [loadError, setLoadError] = useState('');
  const [editDetails, setEditDetails] = useState(false);

  const load = useCallback(async () => {
    if (isSuperAdmin || !hotelId) return;
    try {
      const res = await fetch('/api/channel-manager/status', { headers: headers(hotelId) });
      const data = await res.json();
      if (!res.ok || !data?.success) throw new Error(data?.error || 'Could not load');
      setStatus(data);
      setLoadError('');
    } catch (e: any) {
      setLoadError(e?.message || 'Could not load Channel Manager status.');
    }
  }, [hotelId, isSuperAdmin]);

  useEffect(() => {
    load();
  }, [load]);

  if (isSuperAdmin) return <>{children}</>;
  if (loadError) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
        {loadError}{' '}
        <button className="underline font-bold" onClick={load}>
          Try again
        </button>
      </div>
    );
  }
  if (!status) return <div className="p-6 text-sm text-luxury-brown-600">Loading Channel Manager…</div>;

  if (!status.hasChannelManager) {
    return <BuyChannelManager status={status} hotelId={hotelId} systemWebsite={shellCtx?.systemWebsite} onDone={load} />;
  }

  if (!status.details || editDetails) {
    return (
      <ChannelManagerDetailsForm
        hotelId={hotelId}
        rooms={rooms}
        hotel={shellCtx?.activeHotelObj}
        initial={status.details}
        onCancel={status.details ? () => setEditDetails(false) : undefined}
        onSaved={async () => {
          setEditDetails(false);
          await load();
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
        <span className="flex items-center gap-2 font-semibold">
          <CheckCircle2 className="w-4 h-4" /> Channel Manager active. Property details sent
          {status.details?.submittedAt ? ` on ${new Date(status.details.submittedAt).toLocaleDateString('en-IN')}` : ''}.
        </span>
        <button className="text-xs font-bold underline" onClick={() => setEditDetails(true)}>
          Edit details
        </button>
      </div>
      {children}
    </div>
  );
};

const BuyChannelManager: React.FC<{ status: CmStatus; hotelId: string; systemWebsite: any; onDone: () => void }> = ({
  status,
  hotelId,
  systemWebsite,
  onDone,
}) => {
  const total = status.pricing.totalAmount;
  const rawUpi = String(systemWebsite?.paymentSettings?.upiId || '').trim();
  const upiId = !rawUpi || rawUpi.toLowerCase() === 'directstay@upi' ? '7684023584-4@ybl' : rawUpi;
  const payee = systemWebsite?.paymentSettings?.upiPayeeName?.trim() || systemWebsite?.businessName || 'DirectStay Hospitality SaaS';
  const upiLink = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payee)}&am=${total.toFixed(2)}&cu=INR&tn=${encodeURIComponent('DirectStay Channel Manager')}`;
  const [qr, setQr] = useState('');
  const [utr, setUtr] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    QRCode.toDataURL(upiLink, { width: 220, margin: 1 })
      .then(setQr)
      .catch(() => setQr(''));
  }, [upiLink]);

  const submit = async () => {
    setError('');
    if (utr.trim().length < 6) {
      setError('Enter the UTR / payment reference (at least 6 characters).');
      return;
    }
    setSending(true);
    try {
      const res = await fetch('/api/channel-manager/purchase-request', {
        method: 'POST',
        headers: headers(hotelId),
        body: JSON.stringify({ utrNumber: utr.trim(), paymentMethod: 'UPI' }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setError(data?.error || 'Could not submit.');
        return;
      }
      showToast('Payment sent for verification. Channel Manager turns on once DirectStay verifies it.', 'success');
      onDone();
    } catch (e: any) {
      setError(e?.message || 'Network error.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto rounded-3xl border border-luxury-brown-200 bg-white shadow-xl overflow-hidden" data-cm-buy>
      <div className="bg-gradient-to-r from-luxury-brown-950 to-luxury-brown-900 text-white px-6 py-5 flex items-center gap-3">
        <div className="p-2.5 rounded-2xl bg-luxury-gold-500/20 text-luxury-gold-400">
          <Lock className="w-5 h-5" />
        </div>
        <div>
          <div className="text-lg font-bold">Channel Manager is not in your plan</div>
          <div className="text-xs text-luxury-brown-200">
            Connect Booking.com, Agoda, MakeMyTrip, Goibibo, Expedia, Airbnb and more. Rates and rooms update everywhere from one calendar.
          </div>
        </div>
      </div>

      {status.pendingRequest ? (
        <div className="p-6 flex items-start gap-3 text-sm text-amber-900 bg-amber-50" data-cm-pending>
          <Clock className="w-5 h-5 shrink-0" />
          <div>
            <div className="font-bold">Payment waiting for verification</div>
            <div>
              {inr(status.pendingRequest.totalAmount)} • UTR {status.pendingRequest.utrNumber} • {status.pendingRequest.date}. Channel Manager turns on as soon
              as DirectStay verifies the payment.
            </div>
          </div>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-6 p-6">
          <div className="space-y-3">
            <div className="text-xs font-mono uppercase tracking-widest text-luxury-brown-500">Channel Manager plan</div>
            <div className="text-3xl font-black text-luxury-brown-950" data-cm-price>
              {inr(total)}
            </div>
            <div className="text-xs text-luxury-brown-600">GST included (taxable {inr(status.pricing.baseAmount)} + {status.pricing.gstRate}% GST {inr(status.pricing.gstAmount)})</div>
            <ul className="text-sm text-luxury-brown-800 space-y-1.5 pt-2">
              {['10+ OTAs through Aiosell', 'Rate Calendar: rates, meal plans, stop-sell', 'Rooms close on OTAs when a room is booked or checked in', 'OTA bookings come straight into the PMS', 'Setup by the DirectStay team'].map((t) => (
                <li key={t} className="flex gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" /> {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-luxury-brown-200 p-4 space-y-3">
            <div className="text-sm font-bold">Step 1 — Pay {inr(total)} by UPI</div>
            <div className="flex justify-center">
              {qr ? <img src={qr} alt="UPI QR" className="w-44 h-44" /> : <div className="w-44 h-44 bg-luxury-brown-50 rounded-xl" />}
            </div>
            <div className="text-center text-xs font-mono">{upiId}</div>
            <div className="text-sm font-bold pt-1">Step 2 — Enter UTR / reference</div>
            <input className={inputCls} value={utr} onChange={(e) => setUtr(e.target.value)} placeholder="12-digit UPI UTR" data-cm-utr />
            {error && <div className="text-xs text-red-700">{error}</div>}
            <button
              disabled={sending}
              onClick={submit}
              className="w-full rounded-xl bg-luxury-brown-950 text-white py-2.5 text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60"
              data-cm-submit
            >
              <Send className="w-4 h-4" /> {sending ? 'Sending…' : 'Submit for verification'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const ChannelManagerDetailsForm: React.FC<{
  hotelId: string;
  rooms: { category?: string; hotelId?: string }[];
  hotel: any;
  initial: any | null;
  onCancel?: () => void;
  onSaved: () => void;
}> = ({ hotelId, rooms, hotel, initial, onCancel, onSaved }) => {
  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const r of rooms) if (r && (!r.hotelId || r.hotelId === hotelId)) set.add(String(r.category || 'Standard').trim());
    return Array.from(set).filter(Boolean);
  }, [rooms, hotelId]);

  const [googleMapsLink, setGoogleMapsLink] = useState(initial?.googleMapsLink || '');
  const [propertyType, setPropertyType] = useState(initial?.propertyType || 'Hotel');
  const [roomRows, setRoomRows] = useState<{ category: string; description: string; maxGuests: number }[]>(() =>
    initial?.rooms?.length ? initial.rooms : categories.map((c) => ({ category: c, description: '', maxGuests: 2 }))
  );
  const [mealPlans, setMealPlans] = useState<Record<string, { on: boolean; extra: number }>>(() => {
    const m: Record<string, { on: boolean; extra: number }> = {};
    for (const code of MEAL_PLANS) {
      const found = initial?.mealPlans?.find((x: any) => x.code === code);
      m[code] = { on: found ? true : code === 'EP', extra: found ? Number(found.extraCharge) || 0 : 0 };
    }
    return m;
  });
  const [hotelPolicies, setHotelPolicies] = useState(
    initial?.hotelPolicies ||
      [hotel?.checkInTime ? `Check-in ${hotel.checkInTime}` : '', hotel?.checkOutTime ? `Check-out ${hotel.checkOutTime}` : ''].filter(Boolean).join('. ')
  );
  const [cancellationPolicy, setCancellationPolicy] = useState(initial?.cancellationPolicy || '');
  const [listed, setListed] = useState<Record<string, string>>(() => {
    const m: Record<string, string> = {};
    for (const o of initial?.listedOtas || []) m[o.name] = o.propertyId || '';
    return m;
  });
  const [wanted, setWanted] = useState<string[]>(initial?.wantedOtas || []);
  const [notes, setNotes] = useState(initial?.notes || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setError('');
    setSaving(true);
    try {
      const body = {
        googleMapsLink,
        propertyType,
        rooms: roomRows,
        mealPlans: MEAL_PLANS.filter((c) => mealPlans[c]?.on).map((c) => ({ code: c, extraCharge: mealPlans[c].extra })),
        hotelPolicies,
        cancellationPolicy,
        listedOtas: Object.keys(listed).map((name) => ({ name, propertyId: listed[name] })),
        wantedOtas: wanted,
        notes,
      };
      const res = await fetch('/api/channel-manager/details', { method: 'POST', headers: headers(hotelId), body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setError(data?.error || 'Could not save.');
        return;
      }
      showToast('Details sent. The DirectStay team will set up your channels.', 'success');
      onSaved();
    } catch (e: any) {
      setError(e?.message || 'Network error.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto rounded-3xl border border-luxury-brown-200 bg-white shadow-xl overflow-hidden" data-cm-details>
      <div className="bg-gradient-to-r from-luxury-brown-950 to-luxury-brown-900 text-white px-6 py-5 flex items-center gap-3">
        <div className="p-2.5 rounded-2xl bg-luxury-gold-500/20 text-luxury-gold-400">
          <Radio className="w-5 h-5" />
        </div>
        <div>
          <div className="text-lg font-bold">Channel Manager setup details</div>
          <div className="text-xs text-luxury-brown-200">
            Hotel name, address, phone, rooms and rates are taken from your PMS. Only fill in what is below.
          </div>
        </div>
      </div>
      <div className="p-6 space-y-5">
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Google Maps link of the property *</label>
            <input className={inputCls} value={googleMapsLink} onChange={(e) => setGoogleMapsLink(e.target.value)} placeholder="https://maps.app.goo.gl/…" data-cm-maps />
          </div>
          <div>
            <label className={labelCls}>Property type *</label>
            <select className={inputCls} value={propertyType} onChange={(e) => setPropertyType(e.target.value)}>
              {PROPERTY_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <div className={labelCls}>Room types (description shown on OTAs) *</div>
          <div className="space-y-2">
            {roomRows.map((r, i) => (
              <div key={r.category} className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-3 text-sm font-semibold">{r.category}</div>
                <input
                  className={`${inputCls} col-span-7`}
                  value={r.description}
                  placeholder="e.g. 220 sq ft, queen bed, AC, city view"
                  onChange={(e) => setRoomRows(roomRows.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))}
                  data-cm-room-desc
                />
                <input
                  type="number"
                  min={1}
                  max={10}
                  className={`${inputCls} col-span-2`}
                  value={r.maxGuests}
                  title="Max guests"
                  onChange={(e) => setRoomRows(roomRows.map((x, j) => (j === i ? { ...x, maxGuests: Number(e.target.value) || 1 } : x)))}
                />
              </div>
            ))}
            {roomRows.length === 0 && <div className="text-xs text-red-700">Add rooms in Property Setup first.</div>}
          </div>
          <div className="text-[11px] text-luxury-brown-500 mt-1">Last box: maximum guests in the room.</div>
        </div>

        <div>
          <div className={labelCls}>Meal plans you sell (extra charge per night over room-only rate)</div>
          <div className="flex flex-wrap gap-3">
            {MEAL_PLANS.map((c) => (
              <label key={c} className="flex items-center gap-2 rounded-xl border border-luxury-brown-200 px-3 py-2 text-sm">
                <input type="checkbox" checked={mealPlans[c].on} onChange={(e) => setMealPlans({ ...mealPlans, [c]: { ...mealPlans[c], on: e.target.checked } })} />
                <span className="font-bold">{c}</span>
                {c !== 'EP' && (
                  <input
                    type="number"
                    min={0}
                    className="w-20 rounded-lg border border-luxury-brown-200 px-2 py-1 text-xs"
                    value={mealPlans[c].extra}
                    onChange={(e) => setMealPlans({ ...mealPlans, [c]: { ...mealPlans[c], extra: Number(e.target.value) || 0 } })}
                  />
                )}
              </label>
            ))}
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Hotel policies (check-in/out, ID, pets, smoking…)</label>
            <textarea className={inputCls} rows={4} value={hotelPolicies} onChange={(e) => setHotelPolicies(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Cancellation policy *</label>
            <textarea
              className={inputCls}
              rows={4}
              value={cancellationPolicy}
              onChange={(e) => setCancellationPolicy(e.target.value)}
              placeholder="e.g. Free cancellation up to 48 hours before check-in, then 1 night charged."
              data-cm-cancel
            />
          </div>
        </div>

        <div>
          <div className={labelCls}>Already listed on these OTAs? Tick and add the property ID (no passwords)</div>
          <div className="grid md:grid-cols-2 gap-2">
            {OTA_NAMES.map((name) => {
              const on = name in listed;
              return (
                <div key={name} className="flex items-center gap-2">
                  <label className="flex items-center gap-2 text-sm w-40">
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={(e) => {
                        const next = { ...listed };
                        if (e.target.checked) next[name] = '';
                        else delete next[name];
                        setListed(next);
                        if (e.target.checked) setWanted(wanted.filter((w) => w !== name));
                      }}
                    />
                    {name}
                  </label>
                  {on && (
                    <input className="flex-1 rounded-lg border border-luxury-brown-200 px-2 py-1 text-xs" placeholder="Property / Hotel ID" value={listed[name]} onChange={(e) => setListed({ ...listed, [name]: e.target.value })} />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <div className={labelCls}>Not listed yet but want these OTAs</div>
          <div className="flex flex-wrap gap-2">
            {OTA_NAMES.filter((n) => !(n in listed)).map((name) => {
              const on = wanted.includes(name);
              return (
                <button
                  type="button"
                  key={name}
                  onClick={() => setWanted(on ? wanted.filter((w) => w !== name) : [...wanted, name])}
                  className={`rounded-full px-3 py-1 text-xs font-semibold border ${on ? 'bg-luxury-brown-950 text-white border-luxury-brown-950' : 'border-luxury-brown-200 text-luxury-brown-700'}`}
                >
                  {name}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className={labelCls}>Anything else</label>
          <textarea className={inputCls} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>

        {error && <div className="text-sm text-red-700" data-cm-error>{error}</div>}
        <div className="flex justify-end gap-2">
          {onCancel && (
            <button className="rounded-xl border border-luxury-brown-200 px-4 py-2 text-sm font-bold" onClick={onCancel}>
              Cancel
            </button>
          )}
          <button disabled={saving} onClick={save} className="rounded-xl bg-luxury-brown-950 text-white px-5 py-2 text-sm font-bold disabled:opacity-60" data-cm-save>
            {saving ? 'Saving…' : 'Send details'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChannelManagerGate;
