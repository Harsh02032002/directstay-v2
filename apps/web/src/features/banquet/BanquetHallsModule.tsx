import React, { useMemo, useState } from 'react';
import { Building2, CalendarPlus, CheckCircle2, Pencil, Plus, X } from 'lucide-react';
import { useAppShell } from '../../app/app-shell/context';
import { showToast } from '@directstay/shared/lib/toast';
import { addDaysIst, getTodayIst } from '@directstay/shared/dates/reportingDates';
import { calculateBill, normalizeBillSettings, r2, type BillCharge } from '@directstay/shared/billing/billCalculator';
import {
  type BanquetHall,
  type BanquetSlot,
  SLOT_LABEL,
  banquetBill,
  buildHallBookingRecord,
  findHallClash,
  freeRoomsFor,
  hallRentFor,
  hotelHalls,
  isHallBooking,
  normalizeHall,
  slotHours,
  timeToMin,
} from '@directstay/shared/banquet/banquet';

/**
 * Property Setup → Banquet Halls (same as the mobile app: Rooms → Banquet Halls).
 * Halls and their prices live on the hotel record (`banquetHalls`). A hall booking is a "Banquet / Party"
 * advance booking in posAdvanceBookings (so POS → Advance Food Booking lists it too) with the hall fields.
 */

const inr = (n: number) => `₹${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString('en-IN')}`;
const EVENT_TYPES = ['Wedding', 'Reception', 'Birthday', 'Engagement', 'Meeting / Conference', 'Party', 'Other'];
const PAY_METHODS = ['Cash', 'UPI', 'Card', 'Bank Transfer'];
const STEPS = ['Event', 'Hall', 'Food', 'Rooms', 'Guest', 'Bill'] as const;
const input = 'w-full px-3 py-2 rounded-xl border border-slate-200 text-sm';
const btn = 'px-3 py-2 rounded-xl font-bold text-xs disabled:opacity-50';
const ddmmyyyy = (ymd: string) => (/^\d{4}-\d{2}-\d{2}$/.test(ymd) ? `${ymd.slice(8, 10)}-${ymd.slice(5, 7)}-${ymd.slice(0, 4)}` : ymd);
const nowTimeLabel = () =>
  new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
const statusOf = (b: any) => String(b?.status || '');

const emptyHall = (): BanquetHall => ({
  id: '',
  name: '',
  capacity: 0,
  floor: '',
  fullDayRent: 0,
  halfDayRent: 0,
  hourlyRent: 0,
  perPlateRate: 0,
  gstRate: 18,
  active: true,
  notes: '',
});

export default function BanquetHallsModule() {
  const shell = useAppShell();
  const hotel = useMemo(() => shell.activeHotelObj || {}, [shell.activeHotelObj]);
  const hotelId: string = shell.effectiveTenantHotelId || shell.selectedHotelId || hotel.id || '';
  const halls = useMemo(() => hotelHalls(hotel), [hotel]);
  const allAdvance: any[] = useMemo(
    () => (Array.isArray(shell.posAdvanceBookings) ? shell.posAdvanceBookings : []).filter((b: any) => !b.hotelId || b.hotelId === hotelId),
    [shell.posAdvanceBookings, hotelId]
  );
  const hallBookings = useMemo(
    () => allAdvance.filter(isHallBooking).sort((a, b) => String(b.eventDate || '').localeCompare(String(a.eventDate || ''))),
    [allAdvance]
  );
  const canEdit = ['Owner', 'Admin', 'Manager', 'SuperAdmin'].includes(String(shell.currentRole || ''));

  const [editing, setEditing] = useState<BanquetHall | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [settling, setSettling] = useState<any | null>(null);
  const [settleMethod, setSettleMethod] = useState('Cash');
  const [show, setShow] = useState<'upcoming' | 'all'>('upcoming');
  const today = getTodayIst();

  const audit = (action: string, details: string) => {
    try {
      shell.handleAddAuditLogDirectly?.(action, details);
    } catch {
      /* audit is best effort */
    }
  };

  const saveHalls = (next: BanquetHall[]) => {
    shell.handleUpdateSingleHotel({ ...hotel, banquetHalls: next });
  };

  const saveHall = () => {
    if (!editing) return;
    const h = normalizeHall({ ...editing, id: editing.id || `HALL-${Date.now()}` });
    if (!h.name) return showToast('Enter the hall name.', 'error');
    if (h.capacity <= 0) return showToast('Enter how many guests the hall holds.', 'error');
    if (!h.fullDayRent && !h.halfDayRent && !h.hourlyRent && !h.perPlateRate) return showToast('Enter at least one price.', 'error');
    if (halls.some((x) => x.id !== h.id && x.name.toLowerCase() === h.name.toLowerCase())) return showToast('A hall with this name already exists.', 'error');
    const exists = halls.some((x) => x.id === h.id);
    saveHalls(exists ? halls.map((x) => (x.id === h.id ? h : x)) : [...halls, h]);
    audit(exists ? 'Banquet Hall Updated' : 'Banquet Hall Added', `${h.name}: ${h.capacity} guests, full day ${inr(h.fullDayRent)}, half day ${inr(h.halfDayRent)}, per hour ${inr(h.hourlyRent)}, per plate ${inr(h.perPlateRate)}, GST ${h.gstRate}%`);
    showToast(`${h.name} saved.`, 'success');
    setEditing(null);
  };

  const toggleHall = (h: BanquetHall) => {
    saveHalls(halls.map((x) => (x.id === h.id ? { ...x, active: !x.active } : x)));
    audit('Banquet Hall ' + (h.active ? 'Closed' : 'Opened'), h.name);
  };

  const updateBooking = (id: string, fn: (b: any) => any) => {
    shell.handleUpdatePosAdvanceBookings(allAdvance.map((b) => (b.id === id ? fn(b) : b)));
  };

  const settle = () => {
    const b = settling;
    if (!b) return;
    const bal = Number(b.balanceAmount) || 0;
    updateBooking(b.id, (x) => ({
      ...x,
      advanceAmount: Number(x.totalAmount) || 0,
      balanceAmount: 0,
      paymentStatus: 'Paid',
      status: 'Completed',
      payments: [
        ...(Array.isArray(x.payments) ? x.payments : []),
        ...(bal > 0
          ? [{ id: `FAP-${Date.now()}`, method: settleMethod, amount: bal, date: today, time: nowTimeLabel(), recordedBy: shell.loggedInUser || 'Admin', paymentType: 'Balance' }]
          : []),
      ],
    }));
    audit('Banquet Hall Booking Settled', `${b.bookingNumber}: ${inr(bal)} by ${settleMethod}`);
    showToast(`${inr(bal)} received for ${b.bookingNumber}.`, 'success');
    setSettling(null);
  };

  const cancelBooking = (b: any) => {
    if (!window.confirm(`Cancel ${b.bookingNumber} (${b.hallName} on ${ddmmyyyy(b.eventDate)})? The hall becomes free again.`)) return;
    updateBooking(b.id, (x) => ({ ...x, status: 'Cancelled' }));
    audit('Banquet Hall Booking Cancelled', `${b.bookingNumber} ${b.hallName} ${b.eventDate}`);
  };

  const list = show === 'upcoming' ? hallBookings.filter((b) => String(b.eventDate || '') >= today && statusOf(b) !== 'Cancelled') : hallBookings;

  return (
    <div className="space-y-5 text-sm" id="banquet-halls">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-amber-600" /> Banquet Halls
          </h2>
          <p className="text-xs text-slate-500">Add your halls with price, then book a hall for an event. Rooms for the event can be added in the same booking.</p>
        </div>
        <div className="flex gap-2">
          {canEdit && (
            <button type="button" className={`${btn} bg-white border border-slate-200 text-slate-800`} onClick={() => setEditing(emptyHall())} id="banquet-add-hall">
              <Plus className="w-3.5 h-3.5 inline mr-1" /> Add Hall
            </button>
          )}
          <button
            type="button"
            className={`${btn} bg-slate-900 text-amber-400`}
            onClick={() => (halls.some((h) => h.active) ? setWizardOpen(true) : showToast('Add a hall first.', 'error'))}
            id="banquet-book-hall"
          >
            <CalendarPlus className="w-3.5 h-3.5 inline mr-1" /> Book Hall
          </button>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3" id="banquet-hall-list">
        {halls.length === 0 && <div className="bg-white p-6 rounded-2xl border text-xs text-slate-500">No hall added yet.</div>}
        {halls.map((h) => (
          <div key={h.id} className={`bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-1 ${h.active ? '' : 'opacity-60'}`} data-hall={h.name}>
            <div className="flex items-center justify-between">
              <div className="font-extrabold text-slate-900">{h.name}</div>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${h.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{h.active ? 'Open' : 'Closed'}</span>
            </div>
            <div className="text-xs text-slate-500">
              Up to {h.capacity} guests{h.floor ? ` · ${h.floor}` : ''} · GST {h.gstRate}%
            </div>
            <div className="text-xs text-slate-700">
              {[h.fullDayRent ? `Full day ${inr(h.fullDayRent)}` : '', h.halfDayRent ? `Half day ${inr(h.halfDayRent)}` : '', h.hourlyRent ? `${inr(h.hourlyRent)}/hour` : '', h.perPlateRate ? `${inr(h.perPlateRate)}/plate` : '']
                .filter(Boolean)
                .join(' · ')}
            </div>
            {canEdit && (
              <div className="flex gap-3 pt-1 text-xs">
                <button type="button" className="text-blue-700 font-bold" onClick={() => setEditing({ ...h })}>
                  <Pencil className="w-3 h-3 inline mr-1" /> Edit
                </button>
                <button type="button" className="text-slate-600 font-bold" onClick={() => toggleHall(h)}>
                  {h.active ? 'Close' : 'Open'}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden" id="banquet-bookings">
        <div className="flex items-center gap-2 p-3 border-b border-slate-100 text-xs">
          <span className="font-bold text-slate-900 mr-2">Hall bookings</span>
          {(['upcoming', 'all'] as const).map((k) => (
            <button key={k} type="button" onClick={() => setShow(k)} className={`px-3 py-1.5 rounded-lg font-bold ${show === k ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}>
              {k === 'upcoming' ? 'Upcoming' : 'All'}
            </button>
          ))}
        </div>
        {list.length === 0 && <div className="p-8 text-center text-slate-400 text-xs">No hall bookings here.</div>}
        <div className="divide-y divide-slate-100">
          {list.map((b) => {
            const st = statusOf(b);
            const bal = Number(b.balanceAmount) || 0;
            return (
              <div key={b.id} className="p-4 text-xs space-y-1" data-booking={b.bookingNumber}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-extrabold text-slate-900">{b.bookingNumber}</span>
                  <span className="font-bold">{b.hallName}</span>
                  <span className="text-slate-500">
                    {ddmmyyyy(b.eventDate)} · {b.eventTime || SLOT_LABEL[(b.slot as BanquetSlot) || 'full']}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full font-bold ${st === 'Cancelled' ? 'bg-rose-50 text-rose-700' : st === 'Completed' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>{st || 'Confirmed'}</span>
                  <span className="ml-auto font-bold">
                    {b.billedOnStay
                      ? `On room bill${b.billedStayId ? ` (${b.billedStayId})` : ''} · collect at check-out`
                      : `Total ${inr(b.totalAmount)} · Paid ${inr(b.advanceAmount)} · Balance ${inr(bal)}`}
                  </span>
                </div>
                <div className="text-slate-600">
                  {b.eventName || b.eventType} · {b.guestOrGroupName} ({b.mobile}) · {b.pax} guests{b.focPax ? ` (${b.focPax} FOC)` : ''}
                  {Array.isArray(b.linkedRoomBookingIds) && b.linkedRoomBookingIds.length ? ` · Rooms booking: ${b.linkedRoomBookingIds.join(', ')}` : ''}
                </div>
                <div className="text-slate-500">
                  Hall {inr(b.hallRent)} + Food {inr(b.foodAmount)} · GST {inr(b.gstAmount)}
                </div>
                {!b.billedOnStay && st !== 'Cancelled' && st !== 'Completed' && (
                  <div className="flex gap-2 pt-1">
                    <button type="button" className={`${btn} bg-emerald-600 text-white`} onClick={() => { setSettling(b); setSettleMethod('Cash'); }} data-settle>
                      Settle {inr(bal)}
                    </button>
                    <button type="button" className={`${btn} bg-white border border-rose-200 text-rose-700`} onClick={() => cancelBooking(b)}>
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {editing && (
        <Modal title={editing.id ? `Edit ${editing.name}` : 'Add Banquet Hall'} onClose={() => setEditing(null)}>
          <div className="grid grid-cols-2 gap-3 text-xs" id="banquet-hall-form">
            <Field label="Hall name *" span>
              <input className={input} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="e.g. Grand Hall / Lawn" data-field="name" />
            </Field>
            <Field label="Guests it holds *">
              <input className={input} type="number" min={0} value={editing.capacity || ''} onChange={(e) => setEditing({ ...editing, capacity: Number(e.target.value) })} placeholder="200" data-field="capacity" />
            </Field>
            <Field label="Floor / place">
              <input className={input} value={editing.floor || ''} onChange={(e) => setEditing({ ...editing, floor: e.target.value })} placeholder="Ground Floor" />
            </Field>
            <Field label="Full day rent ₹">
              <input className={input} type="number" min={0} value={editing.fullDayRent || ''} onChange={(e) => setEditing({ ...editing, fullDayRent: Number(e.target.value) })} placeholder="25000" data-field="full" />
            </Field>
            <Field label="Half day rent ₹">
              <input className={input} type="number" min={0} value={editing.halfDayRent || ''} onChange={(e) => setEditing({ ...editing, halfDayRent: Number(e.target.value) })} placeholder="15000" data-field="half" />
            </Field>
            <Field label="Per hour ₹">
              <input className={input} type="number" min={0} value={editing.hourlyRent || ''} onChange={(e) => setEditing({ ...editing, hourlyRent: Number(e.target.value) })} placeholder="3000" data-field="hour" />
            </Field>
            <Field label="Food per plate ₹">
              <input className={input} type="number" min={0} value={editing.perPlateRate || ''} onChange={(e) => setEditing({ ...editing, perPlateRate: Number(e.target.value) })} placeholder="500" data-field="plate" />
            </Field>
            <Field label="GST %">
              <input className={input} type="number" min={0} max={28} value={editing.gstRate} onChange={(e) => setEditing({ ...editing, gstRate: Number(e.target.value) })} data-field="gst" />
            </Field>
            <Field label="Notes" span>
              <input className={input} value={editing.notes || ''} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} placeholder="e.g. AC, stage, parking for 50 cars" />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <button type="button" className={`${btn} bg-slate-100 text-slate-700`} onClick={() => setEditing(null)}>
              Cancel
            </button>
            <button type="button" className={`${btn} bg-slate-900 text-amber-400`} onClick={saveHall} id="banquet-save-hall">
              Save Hall
            </button>
          </div>
        </Modal>
      )}

      {settling && (
        <Modal title={`Settle ${settling.bookingNumber}`} onClose={() => setSettling(null)}>
          <div className="text-xs space-y-3">
            <div>
              Balance to receive: <b>{inr(settling.balanceAmount)}</b>
            </div>
            <div className="flex gap-2 flex-wrap">
              {PAY_METHODS.map((m) => (
                <button key={m} type="button" onClick={() => setSettleMethod(m)} className={`${btn} ${settleMethod === m ? 'bg-slate-900 text-amber-400' : 'bg-slate-100 text-slate-700'}`}>
                  {m}
                </button>
              ))}
            </div>
            <button type="button" className={`${btn} bg-emerald-600 text-white w-full py-2.5`} onClick={settle} id="banquet-settle-save">
              <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" /> Receive & Complete
            </button>
          </div>
        </Modal>
      )}

      {wizardOpen && <BanquetBookingWizard halls={halls.filter((h) => h.active)} hotel={hotel} hotelId={hotelId} existing={allAdvance} onClose={() => setWizardOpen(false)} onAudit={audit} />}
    </div>
  );
}

const Field: React.FC<{ label: string; span?: boolean; children: React.ReactNode }> = ({ label, span, children }) => (
  <label className={`block space-y-1 ${span ? 'col-span-2' : ''}`}>
    <span className="font-bold text-slate-600">{label}</span>
    {children}
  </label>
);

const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }> = ({ title, onClose, children, wide }) => (
  <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" role="dialog" aria-label={title}>
    <div className={`bg-white rounded-2xl shadow-xl w-full ${wide ? 'max-w-2xl' : 'max-w-lg'} max-h-[90vh] overflow-y-auto p-5`}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-extrabold text-slate-900">{title}</h3>
        <button type="button" onClick={onClose} aria-label="Close">
          <X className="w-4 h-4 text-slate-500" />
        </button>
      </div>
      {children}
    </div>
  </div>
);

// ------------------------------------------------------------------ booking wizard

function BanquetBookingWizard({
  halls,
  hotel,
  hotelId,
  existing,
  onClose,
  onAudit,
}: {
  halls: BanquetHall[];
  hotel: any;
  hotelId: string;
  existing: any[];
  onClose: () => void;
  onAudit: (action: string, details: string) => void;
}) {
  const shell = useAppShell();
  const today = getTodayIst();
  const [step, setStep] = useState(0);
  const [eventType, setEventType] = useState('Wedding');
  const [eventName, setEventName] = useState('');
  const [eventDate, setEventDate] = useState(today);
  const [slot, setSlot] = useState<BanquetSlot>('full');
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('16:00');
  const [guests, setGuests] = useState('');
  const [hallId, setHallId] = useState('');
  const [plateRate, setPlateRate] = useState('');
  const [focPax, setFocPax] = useState('');
  const [menu, setMenu] = useState('');
  const [wantRooms, setWantRooms] = useState(false);
  const [roomNights, setRoomNights] = useState('1');
  const [pickedRooms, setPickedRooms] = useState<string[]>([]);
  const [hostName, setHostName] = useState('');
  const [mobile, setMobile] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [discount, setDiscount] = useState('');
  const [advance, setAdvance] = useState('');
  const [payMethod, setPayMethod] = useState('UPI');

  const rooms: any[] = useMemo(() => (Array.isArray(shell.rooms) ? shell.rooms : []).filter((r: any) => !r.hotelId || r.hotelId === hotelId), [shell.rooms, hotelId]);
  const bookings: any[] = useMemo(() => (Array.isArray(shell.bookings) ? shell.bookings : []), [shell.bookings]);
  const checkins: any[] = useMemo(() => (Array.isArray(shell.checkins) ? shell.checkins : []), [shell.checkins]);

  const hall = halls.find((h) => h.id === hallId);
  const guestCount = Math.max(0, Math.round(Number(guests) || 0));
  const hours = slot === 'hourly' ? slotHours(startTime, endTime) : 0;

  const hallStatus = (h: BanquetHall) => {
    const price = hallRentFor(h, slot, hours);
    if (price <= 0) return { ok: false, why: `No ${SLOT_LABEL[slot].toLowerCase()} rent set`, price };
    if (guestCount > h.capacity) return { ok: false, why: `Holds only ${h.capacity} guests`, price };
    const clash = findHallClash(existing, { hallId: h.id, date: eventDate, slot, start: startTime, end: endTime });
    if (clash) return { ok: false, why: `Booked: ${clash.bookingNumber} (${clash.eventTime})`, price };
    return { ok: true, why: '', price };
  };

  const checkOut = addDaysIst(eventDate, Math.max(1, Math.round(Number(roomNights) || 1)));
  const busyList = useMemo(() => {
    const inHouse = checkins
      .filter((c) => !String(c.status || '').toLowerCase().includes('out') && !c.isCheckedOut)
      .map((c) => ({ roomNumber: c.roomNumber, roomNumbers: c.roomNumbers, checkInDate: String(c.checkInDate || c.arrivalDate || '').slice(0, 10), checkOutDate: String(c.checkOutDate || c.departureDate || '').slice(0, 10), status: 'Checked In' }));
    return [...bookings, ...inHouse];
  }, [bookings, checkins]);
  const freeRooms = useMemo(() => freeRoomsFor(rooms, busyList, eventDate, checkOut, today), [rooms, busyList, eventDate, checkOut, today]);
  const roomRateTotal = pickedRooms.reduce((s, n) => s + (Number(rooms.find((x) => String(x.number) === n)?.rate) || 0), 0);

  const bill = banquetBill({
    hallRent: hall ? hallRentFor(hall, slot, hours) : 0,
    guests: guestCount,
    focPax: Number(focPax) || 0,
    plateRate: Number(plateRate) || 0,
    discount: Number(discount) || 0,
    gstRate: hall?.gstRate ?? 18,
  });

  const validate = (s: number): string => {
    if (s === 0) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate) || eventDate < today) return 'Choose today or a future event date.';
      if (slot !== 'full') {
        const a = timeToMin(startTime);
        const b = timeToMin(endTime);
        if (a === null || b === null) return 'Enter the time as HH:MM, e.g. 18:30.';
        if (b <= a) return 'End time must be after the start time.';
      }
      if (guestCount <= 0) return 'Enter how many guests will come.';
    }
    if (s === 1) {
      if (!hall) return 'Choose a hall.';
      const hs = hallStatus(hall);
      if (!hs.ok) return `${hall.name}: ${hs.why}.`;
    }
    if (s === 2 && (Number(focPax) || 0) > guestCount) return 'FOC guests cannot be more than total guests.';
    if (s === 3 && wantRooms && pickedRooms.length === 0) return 'Pick at least one room, or untick "Add rooms".';
    if (s === 4) {
      if (!hostName.trim()) return 'Enter the host / guest name.';
      if (mobile.replace(/\D/g, '').length < 10) return 'Enter a valid 10-digit mobile number.';
    }
    if (s === 5) {
      if (bill.total <= 0) return 'Total must be more than ₹0.';
      if ((Number(advance) || 0) > bill.total) return 'Advance cannot be more than the total.';
    }
    return '';
  };

  const next = () => {
    const err = validate(step);
    if (err) return showToast(err, 'error');
    if (step === 1 && hall && !plateRate) setPlateRate(hall.perPlateRate ? String(hall.perPlateRate) : '');
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  /** The event's rooms as one Event reservation (same fields the reservation form and the app save). */
  const buildRoomsBooking = (fabNumber: string) => {
    const nights = Math.max(1, Math.round(Number(roomNights) || 1));
    const settings = normalizeBillSettings(hotel);
    const withGst = hotel?.isGstEnabled !== false;
    const charges: BillCharge[] = pickedRooms.map((n) => {
      const rate = Number(rooms.find((x) => String(x.number) === n)?.rate) || 0;
      return { id: `room-${n}`, kind: 'room', description: `Room ${n} Charges`, amount: r2(rate * nights), rate, nights, roomNumber: n } as BillCharge;
    });
    const roomGross = r2(charges.reduce((s, c) => s + Number(c.amount || 0), 0));
    const b = calculateBill({ charges, payments: [], discount: 0, gstEnabled: withGst, settings } as any);
    const id = `EVT-BKG-${Date.now().toString().slice(-6)}`;
    const primary = rooms.find((x) => String(x.number) === pickedRooms[0]);
    const group = eventName.trim() || `${eventType} - ${hostName.trim()}`;
    const venue = `${hall!.name} • ${fabNumber}`;
    return {
      id,
      bookingNo: id,
      hotelId,
      bookedServices: [],
      otherServices: [],
      guestName: hostName.trim(),
      customerName: hostName.trim(),
      mobile: mobile.trim(),
      email: '',
      address: '',
      companyName: companyName.trim(),
      gstNumber: withGst ? gstNumber.trim().toUpperCase() : '',
      checkInDate: eventDate,
      arrivalTime: '',
      checkOutDate: checkOut,
      departureTime: '',
      nights,
      adults: 2,
      children: 0,
      roomNumber: pickedRooms.join(', '),
      roomNumbers: pickedRooms,
      roomType: primary?.category || 'Deluxe',
      bookingAmount: roomGross,
      roomSubtotal: roomGross,
      discountAmount: 0,
      gstRate: b.headlineGstRate,
      gstAmount: b.totalTax,
      isWithoutGst: !withGst,
      gstInvoice: withGst,
      taxRate: b.headlineGstRate,
      taxAmount: b.totalTax,
      totalPayable: b.grandTotal,
      advanceAmount: 0,
      amountPaid: 0,
      dueAmount: b.balance,
      paymentMethod: payMethod,
      payments: [],
      paymentStatus: 'Unpaid',
      bookingSource: 'Direct',
      bookingType: 'Event',
      bookingCategory: 'event',
      groupName: group,
      eventVenueName: venue,
      status: 'Confirmed',
      isCheckedIn: false,
      isCompleted: false,
      bookingDate: today,
      notes: [`Group/Event: ${group}`, `Venue: ${venue}`, pickedRooms.length > 1 ? `Multi-Room (${pickedRooms.join(', ')})` : ''].filter(Boolean).join(' • '),
    };
  };

  const save = () => {
    for (let s = 0; s < STEPS.length; s++) {
      const err = validate(s);
      if (err) {
        setStep(s);
        return showToast(err, 'error');
      }
    }
    if (!hall) return;
    const record: any = buildHallBookingRecord({
      hotelId,
      existing,
      todayStr: today,
      nowIso: new Date().toISOString(),
      timeLabel: nowTimeLabel(),
      recordedBy: shell.loggedInUser || 'Admin',
      hall,
      eventName: eventName.trim(),
      eventType,
      eventDate,
      slot,
      startTime,
      endTime,
      guests: guestCount,
      focPax: Number(focPax) || 0,
      plateRate: Number(plateRate) || 0,
      menu: menu.trim(),
      bill,
      hostName: hostName.trim(),
      mobile: mobile.trim(),
      companyName: companyName.trim(),
      gstNumber: gstNumber.trim().toUpperCase(),
      notes: notes.trim(),
      advanceAmount: Number(advance) || 0,
      paymentMethod: payMethod,
    } as any);
    let roomMsg = '';
    if (wantRooms && pickedRooms.length > 0) {
      const rb = buildRoomsBooking(record.bookingNumber);
      record.linkedRoomBookingIds = [rb.id];
      shell.handleUpdateBookings([rb, ...bookings]);
      roomMsg = ` Rooms ${pickedRooms.join(', ')} booked (${rb.id}).`;
      onAudit('Event Rooms Booked', `${rb.id} for ${record.bookingNumber}: rooms ${pickedRooms.join(', ')}, ${eventDate} to ${checkOut}`);
    }
    shell.handleUpdatePosAdvanceBookings([record, ...existing]);
    onAudit('Banquet Hall Booked', `${record.bookingNumber}: ${hall.name} on ${eventDate} (${record.eventTime}), ${guestCount} guests, total ${inr(bill.total)}, advance ${inr(Number(advance) || 0)}`);
    showToast(`${record.bookingNumber} • ${hall.name} on ${ddmmyyyy(eventDate)} • Total ${inr(bill.total)}.${roomMsg}`, 'success', 7000);
    onClose();
  };

  return (
    <Modal title="Book Banquet Hall" onClose={onClose} wide>
      <div className="flex gap-1 mb-4 text-[11px] font-bold" id="banquet-steps">
        {STEPS.map((s, i) => (
          <span key={s} className={`flex-1 text-center py-1.5 rounded-lg ${i === step ? 'bg-slate-900 text-amber-400' : i < step ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
            {i + 1}. {s}
          </span>
        ))}
      </div>

      <div className="text-xs space-y-3">
        {step === 0 && (
          <>
            <div className="flex flex-wrap gap-2">
              {EVENT_TYPES.map((t) => (
                <button key={t} type="button" onClick={() => setEventType(t)} className={`${btn} ${eventType === t ? 'bg-slate-900 text-amber-400' : 'bg-slate-100 text-slate-700'}`}>
                  {t}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Event name">
                <input className={input} value={eventName} onChange={(e) => setEventName(e.target.value)} placeholder="e.g. Sharma Wedding" data-field="eventName" />
              </Field>
              <Field label="Event date *">
                <input className={input} type="date" min={today} value={eventDate} onChange={(e) => setEventDate(e.target.value)} data-field="eventDate" />
              </Field>
            </div>
            <div className="flex gap-2">
              {(['full', 'half', 'hourly'] as BanquetSlot[]).map((s) => (
                <button key={s} type="button" onClick={() => setSlot(s)} className={`${btn} ${slot === s ? 'bg-slate-900 text-amber-400' : 'bg-slate-100 text-slate-700'}`} data-slot={s}>
                  {SLOT_LABEL[s]}
                </button>
              ))}
            </div>
            {slot !== 'full' && (
              <div className="grid grid-cols-2 gap-3">
                <Field label="From">
                  <input className={input} type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} data-field="start" />
                </Field>
                <Field label="To">
                  <input className={input} type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} data-field="end" />
                </Field>
              </div>
            )}
            <Field label="How many guests *">
              <input className={input} type="number" min={1} value={guests} onChange={(e) => setGuests(e.target.value)} placeholder="150" data-field="guests" />
            </Field>
          </>
        )}

        {step === 1 && (
          <div className="space-y-2">
            {halls.map((h) => {
              const hs = hallStatus(h);
              return (
                <button
                  key={h.id}
                  type="button"
                  disabled={!hs.ok}
                  onClick={() => setHallId(h.id)}
                  className={`w-full text-left p-3 rounded-xl border ${hallId === h.id ? 'border-amber-500 bg-amber-50' : 'border-slate-200'} disabled:opacity-60`}
                  data-pick-hall={h.name}
                >
                  <div className="font-bold text-slate-900">
                    {h.name} <span className="font-normal text-slate-500">· up to {h.capacity} guests</span>
                  </div>
                  <div className={hs.ok ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>{hs.ok ? `Available • ${inr(hs.price)}` : hs.why}</div>
                </button>
              );
            })}
          </div>
        )}

        {step === 2 && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Food per plate ₹">
                <input className={input} type="number" min={0} value={plateRate} onChange={(e) => setPlateRate(e.target.value)} data-field="plateRate" />
              </Field>
              <Field label="FOC guests (no food charge)">
                <input className={input} type="number" min={0} value={focPax} onChange={(e) => setFocPax(e.target.value)} placeholder="0" data-field="foc" />
              </Field>
            </div>
            <Field label="Menu">
              <textarea className={input} rows={3} value={menu} onChange={(e) => setMenu(e.target.value)} placeholder="e.g. Welcome drink, 2 starters, veg buffet, sweets" data-field="menu" />
            </Field>
            <div className="text-slate-700 font-bold" id="banquet-food-line">
              Food: {Math.max(0, guestCount - (Number(focPax) || 0))} × {inr(Number(plateRate) || 0)} = {inr(bill.foodAmount)}
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <label className="flex items-center gap-2 font-bold">
              <input type="checkbox" checked={wantRooms} onChange={(e) => setWantRooms(e.target.checked)} data-field="wantRooms" /> Add rooms for the event guests
            </label>
            {wantRooms && (
              <>
                <Field label="Nights">
                  <input className={input} type="number" min={1} value={roomNights} onChange={(e) => { setRoomNights(e.target.value); setPickedRooms([]); }} data-field="nights" />
                </Field>
                <div className="text-slate-500">
                  Free rooms from {ddmmyyyy(eventDate)} to {ddmmyyyy(checkOut)}:
                </div>
                <div className="flex flex-wrap gap-2" id="banquet-free-rooms">
                  {freeRooms.length === 0 && <span className="text-slate-400">No free room for these dates.</span>}
                  {freeRooms.map((r: any) => {
                    const n = String(r.number);
                    const on = pickedRooms.includes(n);
                    return (
                      <button key={n} type="button" onClick={() => setPickedRooms(on ? pickedRooms.filter((x) => x !== n) : [...pickedRooms, n])} className={`${btn} ${on ? 'bg-slate-900 text-amber-400' : 'bg-slate-100 text-slate-700'}`} data-room={n}>
                        {n} · {inr(Number(r.rate) || 0)}
                      </button>
                    );
                  })}
                </div>
                {pickedRooms.length > 0 && (
                  <div className="text-slate-700">
                    {pickedRooms.length} room(s), {inr(roomRateTotal)} per night before GST. The room bill is made at check-out, like any reservation.
                  </div>
                )}
              </>
            )}
          </>
        )}

        {step === 4 && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Host / guest name *">
              <input className={input} value={hostName} onChange={(e) => setHostName(e.target.value)} data-field="host" />
            </Field>
            <Field label="Mobile *">
              <input className={input} value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="10 digits" data-field="mobile" />
            </Field>
            <Field label="Company">
              <input className={input} value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
            </Field>
            <Field label="GSTIN">
              <input className={input} value={gstNumber} onChange={(e) => setGstNumber(e.target.value)} />
            </Field>
            <Field label="Notes (decoration, DJ, sound...)" span>
              <input className={input} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
          </div>
        )}

        {step === 5 && (
          <>
            <div className="bg-slate-50 rounded-xl p-3 space-y-1" id="banquet-bill">
              <Row k={`Hall rent (${hall?.name || ''}, ${SLOT_LABEL[slot]})`} v={inr(bill.hallRent)} />
              <Row k={`Food (${Math.max(0, guestCount - (Number(focPax) || 0))} × ${inr(Number(plateRate) || 0)})`} v={inr(bill.foodAmount)} />
              {bill.discount > 0 && <Row k="Discount" v={`− ${inr(bill.discount)}`} />}
              <Row k="Taxable" v={inr(bill.subtotal)} />
              <Row k={`CGST (${(bill.gstRate / 2).toFixed(1)}%)`} v={inr(bill.cgst)} />
              <Row k={`SGST (${(bill.gstRate / 2).toFixed(1)}%)`} v={inr(bill.sgst)} />
              <Row k="Total" v={inr(bill.total)} bold />
              <Row k="Balance after advance" v={inr(Math.max(0, bill.total - (Number(advance) || 0)))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Discount ₹">
                <input className={input} type="number" min={0} value={discount} onChange={(e) => setDiscount(e.target.value)} data-field="discount" />
              </Field>
              <Field label="Advance ₹">
                <input className={input} type="number" min={0} value={advance} onChange={(e) => setAdvance(e.target.value)} data-field="advance" />
              </Field>
            </div>
            <div className="flex gap-2 flex-wrap">
              {PAY_METHODS.map((m) => (
                <button key={m} type="button" onClick={() => setPayMethod(m)} className={`${btn} ${payMethod === m ? 'bg-slate-900 text-amber-400' : 'bg-slate-100 text-slate-700'}`}>
                  {m}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="flex justify-between gap-2 pt-5">
        <button type="button" className={`${btn} bg-slate-100 text-slate-700`} onClick={() => (step === 0 ? onClose() : setStep(step - 1))}>
          {step === 0 ? 'Cancel' : '‹ Back'}
        </button>
        {step < STEPS.length - 1 ? (
          <button type="button" className={`${btn} bg-slate-900 text-amber-400`} onClick={next} id="banquet-next">
            Next: {STEPS[step + 1]} ›
          </button>
        ) : (
          <button type="button" className={`${btn} bg-emerald-600 text-white`} onClick={save} id="banquet-confirm">
            Confirm Booking
          </button>
        )}
      </div>
    </Modal>
  );
}

const Row: React.FC<{ k: string; v: string; bold?: boolean }> = ({ k, v, bold }) => (
  <div className={`flex justify-between ${bold ? 'font-extrabold text-slate-900 text-sm border-t border-slate-200 pt-1' : 'text-slate-700'}`}>
    <span>{k}</span>
    <span>{v}</span>
  </div>
);
