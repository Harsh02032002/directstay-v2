import React, { useMemo, useState } from 'react';
import { Building2, CalendarPlus, Pencil, Plus } from 'lucide-react';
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
  slotHours,
  timeToMin,
} from '@directstay/shared/banquet/banquet';
import {
  MEAL_TYPES,
  MENU_TYPES,
  type ExtraHallUse,
  buildSelectedMenu,
  chargeablePlates,
  extraHallRent,
  functionModuleEnabled,
  hotelAdvancePercent,
  hotelFunctionMenu,
  hotelFunctionPackages,
  packageLimitIssues,
  selectedItemCount,
  selectedMenuText,
  suggestedAdvance,
} from '@directstay/shared/banquet/functionMenu';
import HallForm, { canEditHalls } from './HallForm';
import FunctionMenuSettings, { type FunctionSettingsTab } from './FunctionMenuSettings';
import FunctionMenuPicker from './FunctionMenuPicker';
import HallBookingsList from './HallBookingsList';
import { Modal, PAY_METHODS } from './BanquetModal';

/**
 * Property Setup → Banquet Halls (same as the mobile app: Rooms → Banquet Halls).
 * Halls and their prices live on the hotel record (`banquetHalls`). A hall booking is a "Banquet / Party"
 * advance booking in posAdvanceBookings (so POS → Advance Food Booking lists it too) with the hall fields.
 */

const inr = (n: number) => `₹${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString('en-IN')}`;
const EVENT_TYPES = ['Wedding', 'Reception', 'Birthday', 'Engagement', 'Meeting / Conference', 'Party', 'Other'];
const STEPS = ['Event', 'Hall', 'Food', 'Rooms', 'Guest', 'Bill'] as const;
const input = 'w-full px-3 py-2 rounded-xl border border-slate-200 text-sm';
const btn = 'px-3 py-2 rounded-xl font-bold text-xs disabled:opacity-50';
const ddmmyyyy = (ymd: string) => (/^\d{4}-\d{2}-\d{2}$/.test(ymd) ? `${ymd.slice(8, 10)}-${ymd.slice(5, 7)}-${ymd.slice(0, 4)}` : ymd);
const nowTimeLabel = () =>
  new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });

export default function BanquetHallsModule() {
  const shell = useAppShell();
  const hotel = useMemo(() => shell.activeHotelObj || {}, [shell.activeHotelObj]);
  const hotelId: string = shell.effectiveTenantHotelId || shell.selectedHotelId || hotel.id || '';
  const halls = useMemo(() => hotelHalls(hotel), [hotel]);
  const allAdvance: any[] = useMemo(
    () => (Array.isArray(shell.posAdvanceBookings) ? shell.posAdvanceBookings : []).filter((b: any) => !b.hotelId || b.hotelId === hotelId),
    [shell.posAdvanceBookings, hotelId]
  );
  const canEdit = canEditHalls(shell.currentRole);

  const [editing, setEditing] = useState<BanquetHall | 'new' | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const fnOn = functionModuleEnabled(hotel);
  const [view, setView] = useState<'halls' | FunctionSettingsTab>('halls');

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

  const toggleHall = (h: BanquetHall) => {
    saveHalls(halls.map((x) => (x.id === h.id ? { ...x, active: !x.active } : x)));
    audit('Banquet Hall ' + (h.active ? 'Closed' : 'Opened'), h.name);
  };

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
            <button type="button" className={`${btn} bg-white border border-slate-200 text-slate-800`} onClick={() => setEditing('new')} id="banquet-add-hall">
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

      {fnOn && (
        <div className="flex flex-wrap gap-2 text-xs" id="function-module-tabs">
          {([
            ['halls', 'Halls & Bookings'],
            ['menu', 'Function Menu'],
            ['packages', 'Packages'],
            ['terms', 'Terms & Advance'],
          ] as const).map(([k, label]) => (
            <button key={k} type="button" onClick={() => setView(k)} className={`${btn} ${view === k ? 'bg-slate-900 text-amber-400' : 'bg-white border border-slate-200 text-slate-700'}`} data-function-tab={k}>
              {label}
            </button>
          ))}
        </div>
      )}

      {fnOn && view !== 'halls' ? (
        <FunctionMenuSettings tab={view} canEdit={canEdit} />
      ) : (
      <>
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

      <HallBookingsList />
      </>
      )}

      {editing && (
        <Modal title={editing === 'new' ? 'Add Banquet Hall' : `Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <HallForm hall={editing === 'new' ? null : editing} onSaved={() => setEditing(null)} onCancel={() => setEditing(null)} />
        </Modal>
      )}

      {wizardOpen && <BanquetBookingWizard halls={halls.filter((h) => h.active)} hotel={hotel} hotelId={hotelId} existing={allAdvance} onClose={() => setWizardOpen(false)} onAudit={audit} functionOn={fnOn} />}
    </div>
  );
}

const Field: React.FC<{ label: string; span?: boolean; children: React.ReactNode }> = ({ label, span, children }) => (
  <label className={`block space-y-1 ${span ? 'col-span-2' : ''}`}>
    <span className="font-bold text-slate-600">{label}</span>
    {children}
  </label>
);

// ------------------------------------------------------------------ booking wizard

function BanquetBookingWizard({
  halls,
  hotel,
  hotelId,
  existing,
  onClose,
  onAudit,
  functionOn = false,
}: {
  halls: BanquetHall[];
  hotel: any;
  hotelId: string;
  existing: any[];
  onClose: () => void;
  onAudit: (action: string, details: string) => void;
  functionOn?: boolean;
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
  // Function / Banquet Menu module (SuperAdmin switch).
  const [mealType, setMealType] = useState('Dinner');
  const [menuType, setMenuType] = useState('Veg');
  const [minGuarantee, setMinGuarantee] = useState('');
  const [hallRentIncluded, setHallRentIncluded] = useState(false);
  const [mainPurpose, setMainPurpose] = useState('');
  const [extraHalls, setExtraHalls] = useState<ExtraHallUse[]>([]);
  const [packageId, setPackageId] = useState('');
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [itemNotes, setItemNotes] = useState<Record<string, string>>({});
  const [guestAddress, setGuestAddress] = useState('');
  const fnMenu = useMemo(() => (functionOn ? hotelFunctionMenu(hotel) : []), [functionOn, hotel]);
  const fnPackages = useMemo(() => (functionOn ? hotelFunctionPackages(hotel).filter((p) => p.active) : []), [functionOn, hotel]);
  const pkg = fnPackages.find((p) => p.id === packageId) || null;
  const selectedMenu = useMemo(() => (functionOn ? buildSelectedMenu(fnMenu, picked, itemNotes) : []), [functionOn, fnMenu, picked, itemNotes]);
  const limitIssues = useMemo(() => packageLimitIssues(pkg, fnMenu, selectedMenu), [pkg, fnMenu, selectedMenu]);
  const minG = functionOn ? Math.max(0, Math.round(Number(minGuarantee) || 0)) : 0;

  const rooms: any[] = useMemo(() => (Array.isArray(shell.rooms) ? shell.rooms : []).filter((r: any) => !r.hotelId || r.hotelId === hotelId), [shell.rooms, hotelId]);
  const bookings: any[] = useMemo(() => (Array.isArray(shell.bookings) ? shell.bookings : []), [shell.bookings]);
  const checkins: any[] = useMemo(() => (Array.isArray(shell.checkins) ? shell.checkins : []), [shell.checkins]);

  const hall = halls.find((h) => h.id === hallId);
  const hallsMaxCapacity = halls.reduce((m, h) => Math.max(m, h.capacity || 0), 0);
  const guestCount = Math.max(0, Math.round(Number(guests) || 0));
  const hours = slot === 'hourly' ? slotHours(startTime, endTime) : 0;

  const hallStatus = (h: BanquetHall) => {
    const price = functionOn && hallRentIncluded ? 0 : hallRentFor(h, slot, hours);
    if (price <= 0 && !(functionOn && hallRentIncluded)) return { ok: false, why: `No ${SLOT_LABEL[slot].toLowerCase()} rent set`, price };
    if (guestCount > h.capacity) return { ok: false, why: `Holds only ${h.capacity} guests`, price };
    const clash = findHallClash(existing, { hallId: h.id, date: eventDate, slot, start: startTime, end: endTime });
    if (clash) return { ok: false, why: `Booked: ${clash.bookingNumber} (${clash.eventTime})`, price };
    return { ok: true, why: '', price };
  };

  /** Problem with one extra hall (wrong time, same as main hall, or already booked), or ''. */
  const extraHallProblem = (x: ExtraHallUse): string => {
    if (!x.hallId) return 'Choose the hall.';
    if (x.hallId === hallId) return 'This is already the main hall.';
    const a = timeToMin(x.startTime);
    const b = timeToMin(x.endTime);
    if (a === null || b === null || b <= a) return 'Enter From and To time (To after From).';
    const clash = findHallClash(existing, { hallId: x.hallId, date: eventDate, slot: 'hourly', start: x.startTime, end: x.endTime });
    if (clash) return `Booked: ${clash.bookingNumber} (${clash.eventTime})`;
    const dup = extraHalls.filter((y) => y !== x && y.hallId === x.hallId).some((y) => {
      const c = timeToMin(y.startTime);
      const d = timeToMin(y.endTime);
      return c !== null && d !== null && a < d && c < b;
    });
    return dup ? 'Same hall twice at the same time.' : '';
  };
  const extraRentTotal = extraHalls.reduce((s, x) => s + (Number(x.rent) || 0), 0);

  const checkOut = addDaysIst(eventDate, Math.max(1, Math.round(Number(roomNights) || 1)));
  const busyList = useMemo(() => {
    const inHouse = checkins
      .filter((c) => !String(c.status || '').toLowerCase().includes('out') && !c.isCheckedOut)
      .map((c) => ({ roomNumber: c.roomNumber, roomNumbers: c.roomNumbers, checkInDate: String(c.checkInDate || c.arrivalDate || '').slice(0, 10), checkOutDate: String(c.checkOutDate || c.departureDate || '').slice(0, 10), status: 'Checked In' }));
    return [...bookings, ...inHouse];
  }, [bookings, checkins]);
  const freeRooms = useMemo(() => freeRoomsFor(rooms, busyList, eventDate, checkOut, today), [rooms, busyList, eventDate, checkOut, today]);
  const roomRateTotal = pickedRooms.reduce((s, n) => s + (Number(rooms.find((x) => String(x.number) === n)?.rate) || 0), 0);

  const mainRent = hall ? (functionOn && hallRentIncluded ? 0 : hallRentFor(hall, slot, hours)) : 0;
  const bill = banquetBill({
    hallRent: mainRent + (functionOn && !hallRentIncluded ? extraRentTotal : 0),
    guests: guestCount,
    focPax: Number(focPax) || 0,
    plateRate: Number(plateRate) || 0,
    discount: Number(discount) || 0,
    gstRate: hall?.gstRate ?? 18,
    minGuaranteePax: minG,
  });
  const plates = chargeablePlates(guestCount, Number(focPax) || 0, minG);
  const advancePct = hotelAdvancePercent(hotel);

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
      if (functionOn && minG > 0 && hallsMaxCapacity > 0 && minG > hallsMaxCapacity) return `Minimum guarantee ${minG} is more than the biggest hall holds (${hallsMaxCapacity}).`;
    }
    if (s === 1) {
      if (!hall) return 'Choose a hall.';
      const hs = hallStatus(hall);
      if (!hs.ok) return `${hall.name}: ${hs.why}.`;
      if (functionOn) {
        for (const x of extraHalls) {
          const p = extraHallProblem(x);
          if (p) return `${x.hallName || 'Extra hall'}: ${p}`;
        }
      }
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
    if (step === 2 && functionOn && limitIssues.length && !window.confirm(`${limitIssues.join('\n')}\n\nContinue anyway?`)) return;
    if (step === 1 && hall && !plateRate) setPlateRate(pkg ? String(pkg.ratePerPlate) : hall.perPlateRate ? String(hall.perPlateRate) : '');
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
      menu: functionOn && selectedMenu.length ? selectedMenuText(selectedMenu) : menu.trim(),
      bill,
      hostName: hostName.trim(),
      mobile: mobile.trim(),
      companyName: companyName.trim(),
      gstNumber: gstNumber.trim().toUpperCase(),
      notes: notes.trim(),
      advanceAmount: Number(advance) || 0,
      paymentMethod: payMethod,
    } as any);
    if (functionOn) {
      Object.assign(record, {
        isFunctionBooking: true,
        mealType,
        menuType,
        minGuaranteePax: minG || undefined,
        expectedGuests: guestCount,
        chargeablePax: bill.chargeablePax,
        hallRentIncluded: hallRentIncluded || undefined,
        mainHallPurpose: mainPurpose.trim() || undefined,
        extraHalls: extraHalls.map((x) => ({ ...x, purpose: x.purpose.trim(), rent: hallRentIncluded ? 0 : Number(x.rent) || 0 })),
        packageId: pkg?.id,
        packageName: pkg?.name,
        selectedMenu,
        guestAddress: guestAddress.trim() || undefined,
      });
      if (extraHalls.length) record.tableNumber = [hall.name, ...extraHalls.map((x) => x.hallName)].join(' + ');
    }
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
    <Modal title={functionOn ? 'Book Function / Banquet Hall' : 'Book Banquet Hall'} onClose={onClose} wide xwide={functionOn}>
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
            {functionOn && (
              <div className="grid grid-cols-3 gap-3" id="function-details">
                <Field label="Type of meal">
                  <select className={input} value={mealType} onChange={(e) => setMealType(e.target.value)} data-field="mealType">
                    {MEAL_TYPES.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Type of menu">
                  <select className={input} value={menuType} onChange={(e) => setMenuType(e.target.value)} data-field="menuType">
                    {MENU_TYPES.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Minimum guarantee (pax)">
                  <input className={input} type="number" min={0} value={minGuarantee} onChange={(e) => setMinGuarantee(e.target.value)} placeholder="e.g. 120" data-field="minGuarantee" />
                </Field>
              </div>
            )}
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
                  <div className={hs.ok ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>{hs.ok ? `Available • ${functionOn && hallRentIncluded ? 'rent included' : inr(hs.price)}` : hs.why}</div>
                </button>
              );
            })}
            {functionOn && (
              <div className="space-y-2 pt-2 border-t border-slate-100" id="function-halls">
                <label className="flex items-center gap-2 font-bold">
                  <input type="checkbox" checked={hallRentIncluded} onChange={(e) => setHallRentIncluded(e.target.checked)} data-field="rentIncluded" /> Hall rent included in plate rate (no separate hall rent)
                </label>
                <Field label={`What happens in ${hall?.name || 'the main hall'} (optional)`}>
                  <input className={input} value={mainPurpose} onChange={(e) => setMainPurpose(e.target.value)} placeholder="e.g. Engagement" data-field="mainPurpose" />
                </Field>
                {extraHalls.map((x, i) => {
                  const problem = extraHallProblem(x);
                  const setX = (patch: Partial<ExtraHallUse>) => setExtraHalls(extraHalls.map((y, j) => (j === i ? { ...y, ...patch } : y)));
                  const withRent = (patch: Partial<ExtraHallUse>) => {
                    const merged = { ...x, ...patch };
                    const h2 = halls.find((h) => h.id === merged.hallId);
                    return { ...patch, hallName: h2?.name || '', rent: h2 ? extraHallRent(h2, slot, merged.startTime, merged.endTime) : 0 };
                  };
                  return (
                    <div key={i} className="grid grid-cols-12 gap-2 items-end bg-slate-50 rounded-xl p-2" data-extra-hall={i}>
                      <label className="col-span-3 space-y-1 block">
                        <span className="font-bold text-slate-600">Also use hall</span>
                        <select className={input} value={x.hallId} onChange={(e) => setX(withRent({ hallId: e.target.value }))} data-field="extraHall">
                          <option value="">Choose…</option>
                          {halls.filter((h) => h.id !== hallId).map((h) => (
                            <option key={h.id} value={h.id}>{h.name}</option>
                          ))}
                        </select>
                      </label>
                      <label className="col-span-3 space-y-1 block">
                        <span className="font-bold text-slate-600">For</span>
                        <input className={input} value={x.purpose} onChange={(e) => setX({ purpose: e.target.value })} placeholder="e.g. Dinner" data-field="extraPurpose" />
                      </label>
                      <label className="col-span-2 space-y-1 block">
                        <span className="font-bold text-slate-600">From</span>
                        <input className={input} type="time" value={x.startTime} onChange={(e) => setX(withRent({ startTime: e.target.value }))} data-field="extraStart" />
                      </label>
                      <label className="col-span-2 space-y-1 block">
                        <span className="font-bold text-slate-600">To</span>
                        <input className={input} type="time" value={x.endTime} onChange={(e) => setX(withRent({ endTime: e.target.value }))} data-field="extraEnd" />
                      </label>
                      <label className="col-span-1 space-y-1 block">
                        <span className="font-bold text-slate-600">Rent ₹</span>
                        <input className={input} type="number" min={0} disabled={hallRentIncluded} value={hallRentIncluded ? 0 : x.rent} onChange={(e) => setX({ rent: Math.max(0, Number(e.target.value) || 0) })} />
                      </label>
                      <button type="button" className="col-span-1 text-rose-600 font-bold pb-2" onClick={() => setExtraHalls(extraHalls.filter((_, j) => j !== i))}>✕</button>
                      {problem && <div className="col-span-12 text-rose-700 font-bold">{problem}</div>}
                    </div>
                  );
                })}
                {halls.length > 1 && (
                  <button type="button" className={`${btn} bg-white border border-slate-200 text-slate-700`} onClick={() => setExtraHalls([...extraHalls, { hallId: '', hallName: '', purpose: '', startTime: endTime || '19:00', endTime: '22:00', rent: 0 }])} id="function-add-hall">
                    + Add another hall for this function
                  </button>
                )}
              </div>
            )}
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
            {functionOn ? (
              <>
                {fnPackages.length > 0 && (
                  <Field label="Menu package (optional)">
                    <select
                      className={input}
                      value={packageId}
                      onChange={(e) => {
                        setPackageId(e.target.value);
                        const p = fnPackages.find((x) => x.id === e.target.value);
                        if (p) {
                          setPlateRate(String(p.ratePerPlate));
                          if (p.menuType === 'Veg' && menuType !== 'Veg') setMenuType('Veg');
                        }
                      }}
                      data-field="package"
                    >
                      <option value="">No package (any items)</option>
                      {fnPackages.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} · {inr(p.ratePerPlate)}/plate · {p.menuType}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
                <FunctionMenuPicker
                  menu={fnMenu}
                  menuType={menuType}
                  pkg={pkg}
                  picked={picked}
                  notes={itemNotes}
                  onToggle={(id, on) => setPicked((p) => ({ ...p, [id]: on }))}
                  onNote={(id, note) => setItemNotes((n) => ({ ...n, [id]: note }))}
                />
                {limitIssues.length > 0 && (
                  <div className="bg-rose-50 border border-rose-200 rounded-xl p-2 text-rose-800 font-bold" id="function-limit-warning">
                    {limitIssues.map((t) => (
                      <div key={t}>⚠ {t}</div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <Field label="Event Menu / Food Items">
                <textarea className={input} rows={3} value={menu} onChange={(e) => setMenu(e.target.value)} placeholder="e.g. Welcome drink, 2 starters, veg buffet, sweets" data-field="menu" />
              </Field>
            )}
            <div className="text-slate-700 font-bold" id="banquet-food-line">
              Food: {plates} × {inr(Number(plateRate) || 0)} = {inr(bill.foodAmount)}
              {minG > 0 && plates > Math.max(0, guestCount - (Number(focPax) || 0)) ? ` (minimum guarantee ${minG})` : ''}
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
            {functionOn && (
              <Field label="Address" span>
                <input className={input} value={guestAddress} onChange={(e) => setGuestAddress(e.target.value)} data-field="address" />
              </Field>
            )}
            <Field label="Remarks (decoration, DJ, sound...)" span>
              <input className={input} value={notes} onChange={(e) => setNotes(e.target.value)} data-field="notes" />
            </Field>
          </div>
        )}

        {step === 5 && (
          <>
            <div className="bg-slate-50 rounded-xl p-3 space-y-1" id="banquet-bill">
              <Row k={`Hall rent (${[hall?.name, ...extraHalls.map((x) => x.hallName)].filter(Boolean).join(' + ')}, ${SLOT_LABEL[slot]})${functionOn && hallRentIncluded ? ' – included' : ''}`} v={inr(bill.hallRent)} />
              <Row k={`Food (${plates} × ${inr(Number(plateRate) || 0)})${minG > 0 && plates > Math.max(0, guestCount - (Number(focPax) || 0)) ? ' – minimum guarantee' : ''}`} v={inr(bill.foodAmount)} />
              {functionOn && selectedItemCount(selectedMenu) > 0 && <Row k="Menu items ticked" v={String(selectedItemCount(selectedMenu))} />}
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
            {functionOn && advancePct > 0 && bill.total > 0 && (
              <button type="button" className={`${btn} bg-amber-50 border border-amber-200 text-amber-900`} onClick={() => setAdvance(String(suggestedAdvance(bill.total, advancePct)))} data-testid="function-suggested-advance">
                Use {advancePct}% advance: {inr(suggestedAdvance(bill.total, advancePct))}
              </button>
            )}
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
