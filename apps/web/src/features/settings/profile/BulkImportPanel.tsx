import React, { useRef, useState } from 'react';
import { CheckCircle2, Download, FileUp, Upload, XCircle } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';
import { buildXlsx } from '@directstay/shared/lib/xlsxWriter';
import { parseCsv, readXlsxFirstSheet, rowsToRecords } from '@directstay/shared/lib/xlsxReader';
import { authHeaders } from './propertyAccount';

type Kind = 'guests' | 'reservations' | 'posOrders' | 'menu' | 'rooms' | 'expenses' | 'inventory' | 'vendors';
interface Field { key: string; label: string; labels: string[]; required?: boolean; example: string }

const GUEST_FIELDS: Field[] = [
  { key: 'name', label: 'Guest Name *', labels: ['guest name', 'name', 'full name'], required: true, example: 'Ramesh Kumar' },
  { key: 'mobile', label: 'Mobile *', labels: ['mobile', 'phone', 'mobile number', 'contact'], required: true, example: '9876543210' },
  { key: 'email', label: 'Email', labels: ['email', 'email id'], example: 'ramesh@example.com' },
  { key: 'address', label: 'Address', labels: ['address'], example: 'MG Road' },
  { key: 'city', label: 'City', labels: ['city'], example: 'Raipur' },
  { key: 'state', label: 'State', labels: ['state'], example: 'Chhattisgarh' },
  { key: 'nationality', label: 'Nationality', labels: ['nationality', 'country'], example: 'Indian' },
  { key: 'idType', label: 'ID Type', labels: ['id type', 'id proof', 'id proof type'], example: 'Aadhaar' },
  { key: 'idNumber', label: 'ID Number', labels: ['id number', 'id no', 'aadhaar number', 'id proof number'], example: '123412341234' },
  { key: 'companyName', label: 'Company Name', labels: ['company', 'company name'], example: '' },
  { key: 'gstNumber', label: 'Company GSTIN', labels: ['gstin', 'gst', 'gst number', 'company gstin'], example: '' },
  { key: 'notes', label: 'Notes', labels: ['notes', 'remarks'], example: 'Regular guest' },
];

const RES_FIELDS: Field[] = [
  { key: 'guestName', label: 'Guest Name *', labels: ['guest name', 'name', 'guest'], required: true, example: 'Ramesh Kumar' },
  { key: 'mobile', label: 'Mobile *', labels: ['mobile', 'phone', 'mobile number', 'contact'], required: true, example: '9876543210' },
  { key: 'roomNumber', label: 'Room No *', labels: ['room no', 'room', 'room number'], required: true, example: '101' },
  { key: 'checkInDate', label: 'Check-in Date * (DD-MM-YYYY)', labels: ['check in date', 'check-in date', 'check in', 'arrival', 'from'], required: true, example: '24-12-2026' },
  { key: 'checkOutDate', label: 'Check-out Date * (DD-MM-YYYY)', labels: ['check out date', 'check-out date', 'check out', 'departure', 'to'], required: true, example: '26-12-2026' },
  { key: 'adults', label: 'Adults', labels: ['adults', 'adult', 'pax'], example: '2' },
  { key: 'children', label: 'Children', labels: ['children', 'child', 'kids'], example: '0' },
  { key: 'roomRate', label: 'Room Rate per Night (blank = room rate)', labels: ['room rate', 'rate', 'tariff', 'room rate per night'], example: '' },
  { key: 'advanceAmount', label: 'Advance Paid', labels: ['advance', 'advance paid', 'advance amount'], example: '500' },
  { key: 'advancePaymentMode', label: 'Advance Mode', labels: ['advance mode', 'payment mode', 'mode'], example: 'UPI' },
  { key: 'bookingSource', label: 'Booking Source', labels: ['source', 'booking source', 'channel'], example: 'Walk-in' },
  { key: 'email', label: 'Email', labels: ['email'], example: '' },
  { key: 'city', label: 'City', labels: ['city'], example: 'Raipur' },
  { key: 'state', label: 'State', labels: ['state'], example: '' },
  { key: 'idType', label: 'ID Type', labels: ['id type', 'id proof'], example: 'Aadhaar' },
  { key: 'idNumber', label: 'ID Number', labels: ['id number', 'id no'], example: '' },
  { key: 'companyName', label: 'Company Name', labels: ['company', 'company name'], example: '' },
  { key: 'companyGst', label: 'Company GSTIN', labels: ['gstin', 'gst', 'company gstin'], example: '' },
  { key: 'notes', label: 'Special Requests', labels: ['notes', 'special requests', 'remarks'], example: 'Early check-in' },
];

const POS_ORDER_FIELDS: Field[] = [
  { key: 'orderNumber', label: 'Order No *', labels: ['order no', 'order number', 'bill no', 'kot no', 'order'], required: true, example: 'OLD-1001' },
  { key: 'date', label: 'Date * (DD-MM-YYYY)', labels: ['date', 'order date', 'bill date'], required: true, example: '15-12-2026' },
  { key: 'time', label: 'Time (HH:MM)', labels: ['time'], example: '20:30' },
  { key: 'orderType', label: 'Order Type * (Dine In / Room Service / Takeaway / Delivery)', labels: ['order type', 'type'], required: true, example: 'Takeaway' },
  { key: 'tableNo', label: 'Table No', labels: ['table', 'table no'], example: '' },
  { key: 'roomNumber', label: 'Room No (Room Service)', labels: ['room', 'room no', 'room number'], example: '' },
  { key: 'guestName', label: 'Guest Name', labels: ['guest', 'guest name', 'customer', 'customer name', 'name'], example: 'Amit' },
  { key: 'mobile', label: 'Mobile', labels: ['mobile', 'phone'], example: '' },
  { key: 'itemName', label: 'Item Name *', labels: ['item', 'item name', 'dish'], required: true, example: 'Paneer Butter Masala' },
  { key: 'quantity', label: 'Qty *', labels: ['qty', 'quantity'], required: true, example: '2' },
  { key: 'rate', label: 'Rate (blank = menu price)', labels: ['rate', 'price', 'unit price'], example: '250' },
  { key: 'gstRate', label: 'GST % (blank = hotel setting, 0 = no GST)', labels: ['gst', 'gst %', 'gst rate', 'tax'], example: '5' },
  { key: 'pricesIncludeGst', label: 'Rate includes GST (Yes/No)', labels: ['rate includes gst', 'inclusive', 'incl gst'], example: '' },
  { key: 'discount', label: 'Discount ₹ (whole order)', labels: ['discount'], example: '' },
  { key: 'paymentMethod', label: 'Payment Mode (Cash / UPI / Card / Credit / Room Charge)', labels: ['payment mode', 'payment', 'mode', 'paid by'], example: 'UPI' },
  { key: 'notes', label: 'Notes', labels: ['notes', 'remarks'], example: '' },
];
const MENU_FIELDS: Field[] = [
  { key: 'name', label: 'Item Name *', labels: ['item', 'item name', 'name', 'dish'], required: true, example: 'Veg Biryani' },
  { key: 'category', label: 'Category *', labels: ['category'], required: true, example: 'Main Course' },
  { key: 'price', label: 'Price *', labels: ['price', 'rate', 'mrp'], required: true, example: '220' },
  { key: 'taxRate', label: 'GST %', labels: ['gst', 'gst %', 'tax'], example: '5' },
  { key: 'isVeg', label: 'Veg (Yes/No)', labels: ['veg', 'is veg'], example: 'Yes' },
  { key: 'code', label: 'Item Code', labels: ['code', 'item code'], example: '' },
  { key: 'kitchenStation', label: 'Kitchen Station', labels: ['kitchen', 'station', 'kitchen station'], example: 'Main Kitchen' },
  { key: 'available', label: 'Available (Yes/No)', labels: ['available'], example: 'Yes' },
  { key: 'description', label: 'Description', labels: ['description'], example: '' },
];
const ROOM_FIELDS: Field[] = [
  { key: 'number', label: 'Room No *', labels: ['room', 'room no', 'room number'], required: true, example: '101' },
  { key: 'category', label: 'Category *', labels: ['category', 'room type', 'type'], required: true, example: 'Deluxe' },
  { key: 'rate', label: 'Rate per Night *', labels: ['rate', 'tariff', 'price'], required: true, example: '2500' },
  { key: 'floor', label: 'Floor', labels: ['floor'], example: '1st Floor' },
  { key: 'bedType', label: 'Bed Type', labels: ['bed', 'bed type'], example: 'King' },
  { key: 'baseOccupancy', label: 'Base Occupancy', labels: ['base occupancy', 'base pax'], example: '2' },
  { key: 'maxOccupancy', label: 'Max Occupancy', labels: ['max occupancy', 'max pax'], example: '3' },
  { key: 'extraPersonCharge', label: 'Extra Person Charge', labels: ['extra person', 'extra person charge'], example: '500' },
];
const EXPENSE_FIELDS: Field[] = [
  { key: 'date', label: 'Date * (DD-MM-YYYY)', labels: ['date'], required: true, example: '10-12-2026' },
  { key: 'category', label: 'Category *', labels: ['category', 'head', 'expense head'], required: true, example: 'Electricity & Power' },
  { key: 'description', label: 'Description', labels: ['description', 'details', 'particulars'], example: 'December bill' },
  { key: 'amount', label: 'Total Amount *', labels: ['amount', 'total', 'total amount'], required: true, example: '1180' },
  { key: 'gstAmount', label: 'GST Amount', labels: ['gst', 'gst amount', 'tax'], example: '180' },
  { key: 'vendorName', label: 'Vendor', labels: ['vendor', 'vendor name', 'paid to'], example: 'Power Co.' },
  { key: 'invoiceReference', label: 'Bill / Invoice No', labels: ['bill no', 'invoice no', 'reference'], example: '' },
  { key: 'paymentMethod', label: 'Payment Mode', labels: ['payment mode', 'mode'], example: 'Cash' },
  { key: 'paid', label: 'Paid (Yes/No)', labels: ['paid', 'status'], example: 'Yes' },
  { key: 'department', label: 'Department', labels: ['department'], example: '' },
];
const INVENTORY_FIELDS: Field[] = [
  { key: 'name', label: 'Item Name *', labels: ['item', 'item name', 'name', 'product'], required: true, example: 'Soap Bar' },
  { key: 'category', label: 'Category', labels: ['category'], example: 'Housekeeping' },
  { key: 'unit', label: 'Unit', labels: ['unit', 'uom'], example: 'Pcs' },
  { key: 'purchasePrice', label: 'Purchase Price', labels: ['price', 'purchase price', 'rate'], example: '50' },
  { key: 'currentStock', label: 'Current Stock', labels: ['stock', 'current stock', 'qty', 'quantity'], example: '100' },
  { key: 'minimumStock', label: 'Minimum Stock', labels: ['minimum stock', 'min stock', 'reorder level'], example: '10' },
  { key: 'code', label: 'Item Code', labels: ['code', 'sku'], example: '' },
  { key: 'supplierName', label: 'Supplier', labels: ['supplier', 'vendor'], example: '' },
];
const VENDOR_FIELDS: Field[] = [
  { key: 'name', label: 'Vendor Name *', labels: ['vendor', 'vendor name', 'name'], required: true, example: 'Sharma Traders' },
  { key: 'companyName', label: 'Company', labels: ['company', 'company name'], example: '' },
  { key: 'category', label: 'Category', labels: ['category'], example: 'Groceries' },
  { key: 'mobile', label: 'Mobile', labels: ['mobile', 'phone'], example: '9876543210' },
  { key: 'email', label: 'Email', labels: ['email'], example: '' },
  { key: 'gstNumber', label: 'GSTIN', labels: ['gstin', 'gst', 'gst number'], example: '' },
  { key: 'address', label: 'Address', labels: ['address'], example: '' },
  { key: 'openingBalance', label: 'Opening Balance', labels: ['opening balance', 'balance'], example: '0' },
];

interface RowResult { row: number; ok: boolean; errors: string[]; label: string; extra?: string }

const CONFIG: Record<Kind, { title: string; fields: Field[]; file: string; help: string; server?: boolean; unit?: string }> = {
  posOrders: {
    title: 'POS Orders',
    unit: 'orders',
    server: true,
    fields: POS_ORDER_FIELDS,
    file: 'DirectStay-POS-Orders-Import-Template.xlsx',
    help: 'Dine In, Room Service, Takeaway and Delivery. One row per item; rows with the same Order No make one order. Room Charge adds the order to the bill of the guest staying in that room now. GST and totals are worked out like the POS screen.',
  },
  menu: {
    title: 'POS Menu',
    unit: 'menu items',
    server: true,
    fields: MENU_FIELDS,
    file: 'DirectStay-POS-Menu-Import-Template.xlsx',
    help: 'Menu items with category, price and GST. Items whose name already exists are skipped.',
  },
  rooms: {
    title: 'Rooms',
    server: true,
    fields: ROOM_FIELDS,
    file: 'DirectStay-Rooms-Import-Template.xlsx',
    help: 'Room number, category and rate. Room numbers that already exist are skipped.',
  },
  expenses: {
    title: 'Expenses',
    server: true,
    fields: EXPENSE_FIELDS,
    file: 'DirectStay-Expenses-Import-Template.xlsx',
    help: 'Past expenses with date, category and amount. They are saved as approved.',
  },
  inventory: {
    title: 'Inventory Items',
    unit: 'items',
    server: true,
    fields: INVENTORY_FIELDS,
    file: 'DirectStay-Inventory-Import-Template.xlsx',
    help: 'Stock items with unit, price and current stock. Names that already exist are skipped.',
  },
  vendors: {
    title: 'Vendors',
    server: true,
    fields: VENDOR_FIELDS,
    file: 'DirectStay-Vendors-Import-Template.xlsx',
    help: 'Suppliers with contact and GSTIN. Names that already exist are skipped.',
  },
  guests: {
    title: 'Guests',
    fields: GUEST_FIELDS,
    file: 'DirectStay-Guests-Import-Template.xlsx',
    help: 'Guests whose mobile number is already saved are skipped, so nothing is duplicated.',
  },
  reservations: {
    title: 'Reservations',
    fields: RES_FIELDS,
    file: 'DirectStay-Reservations-Import-Template.xlsx',
    help: 'Only upcoming reservations. The server checks every row: room exists, dates are valid and the room is free (no double booking). Price comes from the room rate unless you give a rate.',
  },
};

function downloadBytes(bytes: Uint8Array, name: string) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

async function readFile(file: File): Promise<string[][]> {
  if (/\.csv$/i.test(file.name)) return parseCsv(await file.text());
  if (!/\.xlsx$/i.test(file.name)) throw new Error('Please upload an .xlsx or .csv file.');
  return readXlsxFirstSheet(new Uint8Array(await file.arrayBuffer()));
}

const ImportCard: React.FC<{ kind: Kind; hotelId: string }> = ({ kind, hotelId }) => {
  const cfg = CONFIG[kind];
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState('');
  const [records, setRecords] = useState<Record<string, string>[]>([]);
  const [results, setResults] = useState<RowResult[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');

  const template = () => {
    const header = cfg.fields.map((f) => f.label);
    const example = cfg.fields.map((f) => f.example);
    const notes = [['How to fill'], ['1. Keep the first row (column names) as it is.'], ['2. Delete the example row and add one row per ' + (kind === 'guests' ? 'guest.' : 'reservation.')],
      ['3. Columns with * are required. Dates as DD-MM-YYYY, e.g. 24-12-2026.'], ['4. Upload the file in DirectStay, check the preview, then press Import.']];
    downloadBytes(buildXlsx([{ name: cfg.title, rows: [header, example] }, { name: 'Instructions', rows: notes }]), cfg.file);
  };

  const preview = async (recs: Record<string, string>[]) => {
    if (cfg.server) {
      const res = await fetch(`/api/import/${kind}`, { method: 'POST', headers: authHeaders(), body: JSON.stringify({ hotelId, dryRun: true, rows: recs }) });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.success) throw new Error(body?.error || 'Could not check the sheet');
      return body.results as RowResult[];
    }
    if (kind === 'reservations') {
      const res = await fetch('/api/import/reservations', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ hotelId, dryRun: true, rows: recs }) });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.success) throw new Error(body?.error || 'Could not check the sheet');
      return (body.results as any[]).map((r) => ({
        row: r.row, ok: r.ok, errors: r.errors || [], label: `${r.guestName || '—'} · Room ${r.roomNumber || '—'} · ${r.checkInDate || '?'} → ${r.checkOutDate || '?'}`,
        extra: r.ok ? `${r.nights} night(s) · ₹${Number(r.total || 0).toLocaleString('en-IN')}` : undefined,
      }));
    }
    const res = await fetch(`/api/custom-guests?hotelId=${encodeURIComponent(hotelId)}`, { headers: authHeaders() });
    const body = await res.json().catch(() => null);
    const existing = new Set((Array.isArray(body?.guests) ? body.guests : []).map((g: any) => String(g?.mobile || '').replace(/\D/g, '').slice(-10)).filter(Boolean));
    const seen = new Set<string>();
    return recs.map((r) => {
      const errors: string[] = [];
      const mob = String(r.mobile || '').replace(/\D/g, '');
      if (!String(r.name || '').trim()) errors.push('Guest name is missing');
      if (mob.length < 10) errors.push('Mobile number must have at least 10 digits');
      else if (existing.has(mob.slice(-10))) errors.push('Already saved (same mobile) – skipped');
      else if (seen.has(mob.slice(-10))) errors.push('Same mobile appears twice in this sheet');
      if (r.email && !/^\S+@\S+\.\S+$/.test(r.email)) errors.push('Email is not valid');
      if (mob.length >= 10) seen.add(mob.slice(-10));
      return { row: Number(r.__row), ok: errors.length === 0, errors, label: `${r.name || '—'} · ${r.mobile || '—'}` };
    });
  };

  const onFile = async (file?: File | null) => {
    if (!file) return;
    setBusy(true); setDone(''); setResults(null); setRecords([]); setFileName(file.name);
    try {
      const rows = await readFile(file);
      const recs = rowsToRecords(rows, cfg.fields.map((f) => ({ key: f.key, labels: [f.label, ...f.labels] })));
      if (!recs.length) throw new Error('No data rows found. Fill the template below the header row.');
      if (recs.length > 500) throw new Error('At most 500 rows per file. Please split the sheet.');
      setRecords(recs);
      setResults(await preview(recs));
    } catch (e: any) {
      showToast(e?.message || 'Could not read the file', 'error');
      setFileName('');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const okRows = (results || []).filter((r) => r.ok);
  const doImport = async () => {
    if (!okRows.length) return;
    setBusy(true);
    try {
      if (cfg.server) {
        const res = await fetch(`/api/import/${kind}`, { method: 'POST', headers: authHeaders(), body: JSON.stringify({ hotelId, dryRun: false, rows: records }) });
        const body = await res.json().catch(() => null);
        if (!res.ok || !body?.success) throw new Error(body?.error || 'Import failed');
        setDone(`${body.summary.ok} ${cfg.unit || cfg.title.toLowerCase()} imported. ${body.summary.failed} skipped. Refresh the page to see them.`);
      } else if (kind === 'reservations') {
        const res = await fetch('/api/import/reservations', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ hotelId, dryRun: false, rows: records }) });
        const body = await res.json().catch(() => null);
        if (!res.ok || !body?.success) throw new Error(body?.error || 'Import failed');
        setDone(`${body.summary.ok} reservation(s) imported. ${body.summary.failed} row(s) skipped. Open Reservations and refresh to see them.`);
      } else {
        const okSet = new Set(okRows.map((r) => r.row));
        const stamp = Date.now();
        const guests = records.filter((r) => okSet.has(Number(r.__row))).map((r, i) => {
          const { __row: _row, ...rest } = r;
          const clean = Object.fromEntries(Object.entries(rest).filter(([, v]) => String(v || '').trim()));
          return { ...clean, id: `GST-IMP-${stamp}-${i + 1}`, hotelId, mobile: String(r.mobile).replace(/[^\d+]/g, ''), gstNumber: (r.gstNumber || '').toUpperCase() || undefined };
        });
        for (let i = 0; i < guests.length; i += 100) {
          const res = await fetch('/api/custom-guests', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ hotelId, guests: guests.slice(i, i + 100) }) });
          const body = await res.json().catch(() => null);
          if (!res.ok || body?.success === false) throw new Error(body?.error || `Import stopped after ${i} guests`);
        }
        setDone(`${guests.length} guest(s) imported. ${(results || []).length - guests.length} row(s) skipped. Open Guest Profiles and refresh to see them.`);
      }
      setResults(null); setRecords([]); setFileName('');
      showToast('Import finished', 'success');
    } catch (e: any) {
      showToast(e?.message || 'Import failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-luxury-brown-100 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-bold text-sm text-luxury-brown-950">Import {cfg.title}</p>
          <p className="text-[11px] text-luxury-brown-600 max-w-xl">{cfg.help}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={template} className="px-3 py-2 rounded-xl border border-luxury-brown-200 text-xs font-bold text-luxury-brown-800 inline-flex items-center gap-1.5 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> Template
          </button>
          <button type="button" disabled={busy} onClick={() => inputRef.current?.click()} className="px-3 py-2 rounded-xl bg-luxury-brown-900 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer">
            <FileUp className="w-3.5 h-3.5" /> {busy && !results ? 'Reading…' : 'Upload Excel / CSV'}
          </button>
          <input ref={inputRef} type="file" accept=".xlsx,.csv" aria-label={`Upload ${cfg.title} file`} className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        </div>
      </div>
      {done && <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" /> {done}</p>}
      {results && (
        <div className="space-y-2">
          <p className="text-xs text-luxury-brown-700">
            <b>{fileName}</b>: {results.length} {kind === 'posOrders' ? 'order(s)' : 'row(s)'} · <span className="text-emerald-700 font-bold">{okRows.length} ready</span> ·{' '}
            <span className="text-rose-700 font-bold">{results.length - okRows.length} with problems</span>
          </p>
          <div className="max-h-72 overflow-y-auto rounded-xl border border-luxury-brown-100 divide-y divide-luxury-brown-50">
            {results.map((r) => (
              <div key={r.row} className={`px-3 py-2 text-xs flex gap-2 ${r.ok ? '' : 'bg-rose-50/60'}`}>
                {r.ok ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" /> : <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />}
                <div>
                  <span className="font-mono text-luxury-brown-500">Row {r.row}</span> · <span className="text-luxury-brown-900">{r.label}</span>
                  {r.extra && <span className="text-luxury-brown-500"> · {r.extra}</span>}
                  {!r.ok && <div className="text-rose-700">{r.errors.join('; ')}</div>}
                </div>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" disabled={busy || !okRows.length} onClick={doImport} className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> {busy ? 'Importing…' : `Import ${okRows.length} ${cfg.unit || cfg.title.toLowerCase()}`}
            </button>
            <button type="button" disabled={busy} onClick={() => { setResults(null); setRecords([]); setFileName(''); }} className="px-4 py-2 rounded-xl border border-luxury-brown-200 text-xs font-bold text-luxury-brown-700 cursor-pointer">
              Cancel
            </button>
          </div>
          {results.length - okRows.length > 0 && <p className="text-[11px] text-luxury-brown-500">Rows with problems are not imported. Fix them in the sheet and upload again.</p>}
        </div>
      )}
    </div>
  );
};

export const BulkImportPanel: React.FC<{ hotelId: string }> = ({ hotelId }) => (
  <div className="bg-white border border-luxury-brown-100 rounded-3xl p-6 shadow-sm space-y-4">
    <div>
      <h3 className="font-serif font-bold text-lg text-luxury-brown-950">Bulk Import from Excel</h3>
      <p className="text-xs text-luxury-brown-600 mt-1">
        Download the template, fill it in Excel (or Google Sheets), and upload. You see a preview with any problems before
        anything is saved. Every import is written to the Activity Log.
      </p>
    </div>
    {(['reservations', 'guests', 'posOrders', 'menu', 'rooms', 'expenses', 'inventory', 'vendors'] as Kind[]).map((k) => (
      <ImportCard key={k} kind={k} hotelId={hotelId} />
    ))}
  </div>
);

export default BulkImportPanel;
