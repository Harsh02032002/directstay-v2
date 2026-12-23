import React, { useMemo, useState } from 'react';
import { Boxes, BedDouble, Building2, CheckCircle2, ClipboardList, PackageCheck, Truck, Wallet } from 'lucide-react';
import type { Expense, InventoryProduct, InventorySupplier, LaundryOrder } from '@directstay/shared/types/pms';
import type { RoomAsset, StaffMemberRecord } from '@directstay/shared/types/hub';
import { showToast } from '@directstay/shared/lib/toast';
import {
  IN_HOUSE_STAGES,
  LAUNDRY_MODE_LABEL,
  LINEN_LOCATION_LABEL,
  LINEN_LOCATIONS,
  isLinenBatch,
  isLinenTracked,
  laundryTypesAllowed,
  linenBatchPending,
  linenItemPending,
  linenStockOf,
  linenTotal,
  unassignedInRooms,
  type LaundryMode,
  type LinenBatchItem,
  type LinenLaundryType,
  type LinenLocation,
} from '@directstay/shared/laundry/linenStock';
import {
  AuthoritativeApiError,
  callAuthoritativeBillingApi,
  generateIdempotencyKey,
  publishAuthoritativeStatePatch,
} from '../../../../data/billingApi';

type Tab = 'stock' | 'rooms' | 'send' | 'batches';
const MANAGERS = new Set(['SuperAdmin', 'Owner', 'Admin', 'Manager']);
const PAYERS = new Set(['SuperAdmin', 'Owner', 'Admin', 'Manager', 'Accounts']);
const inr = (v: number) => `₹${(Math.round((Number(v) || 0) * 100) / 100).toLocaleString('en-IN')}`;
const errText = (err: unknown) =>
  err instanceof AuthoritativeApiError ? err.message : err instanceof Error ? err.message : 'Could not save. Please try again.';
const ownOf = <T extends { hotelId?: string }>(arr: T[] | undefined, hotelId: string): T[] =>
  (arr || []).filter((x) => !x.hotelId || x.hotelId === hotelId);
const toInt = (v: string) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export interface LinenStockDeskProps {
  hotelId: string;
  currentRole?: string;
  laundryMode: LaundryMode;
  products: InventoryProduct[];
  suppliers: InventorySupplier[];
  orders: LaundryOrder[];
  expenses: Expense[];
  rooms: RoomAsset[];
  staff: StaffMemberRecord[];
}

const input = 'w-full px-3 py-2 rounded-xl border border-slate-200 text-xs';
const btn = 'px-3 py-2 rounded-xl text-xs font-bold disabled:opacity-50 cursor-pointer';

/** Hotel linen: stock in every place, rooms, laundry batches (in-house / outside) and their costs. All counts come from the server. */
export function LinenStockDesk(props: LinenStockDeskProps) {
  const { hotelId, currentRole = '', laundryMode } = props;
  const isManager = MANAGERS.has(currentRole);
  const canPay = PAYERS.has(currentRole);
  const allowed = laundryTypesAllowed(laundryMode);
  const [tab, setTab] = useState<Tab>('stock');
  const [busy, setBusy] = useState(false);

  const linen = useMemo(() => ownOf(props.products, hotelId).filter(isLinenTracked), [props.products, hotelId]);
  const others = useMemo(() => ownOf(props.products, hotelId).filter((p) => !isLinenTracked(p)), [props.products, hotelId]);
  const batches = useMemo(
    () =>
      ownOf(props.orders, hotelId)
        .filter(isLinenBatch)
        .sort((a, b) => String(b.createdAt || b.date).localeCompare(String(a.createdAt || a.date))),
    [props.orders, hotelId]
  );
  const expenseById = useMemo(() => new Map(ownOf(props.expenses, hotelId).map((e) => [e.id, e])), [props.expenses, hotelId]);
  const roomList = useMemo(
    () => ownOf(props.rooms as any[], hotelId).map((r: any) => ({ number: String(r.number), status: String(r.status || '') })),
    [props.rooms, hotelId]
  );
  const suppliers = useMemo(() => ownOf(props.suppliers, hotelId), [props.suppliers, hotelId]);
  const staffNames = useMemo(() => (props.staff || []).filter((s) => s.status !== 'On Leave').map((s) => s.name).filter(Boolean), [props.staff]);

  const run = async (action: string, body: Record<string, any>, ok: string): Promise<any | null> => {
    setBusy(true);
    try {
      const res = await callAuthoritativeBillingApi(`/api/laundry/linen/${action}`, { hotelId, ...body }, { idempotencyKey: generateIdempotencyKey('LIN') });
      publishAuthoritativeStatePatch({
        hotelId,
        stateRevision: res?.stateRevision,
        mergeMode: 'upsert',
        inventoryProducts: res?.inventoryProducts,
        inventoryStockMovements: res?.inventoryStockMovements,
        laundryOrders: res?.laundryOrders,
        expenses: res?.expenses,
        auditLogs: res?.auditLogs,
      });
      showToast(ok, 'success');
      return res;
    } catch (err) {
      showToast(errText(err), 'error', 7000);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const totals = useMemo(() => {
    const t: Record<LinenLocation, number> = { clean: 0, inRooms: 0, dirty: 0, inHouseLaundry: 0, outsideLaundry: 0, damaged: 0, missing: 0 };
    for (const p of linen) {
      const s = linenStockOf(p);
      for (const l of LINEN_LOCATIONS) t[l] += s[l];
    }
    return t;
  }, [linen]);

  const tabs: Array<[Tab, string, React.ComponentType<{ className?: string }>]> = [
    ['stock', 'Linen Stock', Boxes],
    ['rooms', 'Rooms (Collect / Place)', BedDouble],
    ['send', 'Send to Laundry', Truck],
    ['batches', `Laundry Batches (${batches.filter((b) => linenBatchPending(b) > 0).length} open)`, ClipboardList],
  ];

  return (
    <div className="space-y-4" id="linen-stock-desk">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-bold" id="linen-laundry-mode">
          Laundry type: {LAUNDRY_MODE_LABEL[laundryMode]}
        </span>
        <span className="text-slate-500">Change it in Property Setup → Laundry Settings.</span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2" id="linen-location-totals">
        {LINEN_LOCATIONS.filter((l) => l !== 'inHouseLaundry' || allowed.includes('In-House'))
          .filter((l) => l !== 'outsideLaundry' || allowed.includes('Outside'))
          .map((l) => (
            <div key={l} className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-sm">
              <div className="text-[10px] font-bold uppercase text-slate-500">{LINEN_LOCATION_LABEL[l]}</div>
              <div className="text-xl font-extrabold text-slate-900" data-loc={l}>
                {totals[l]}
              </div>
            </div>
          ))}
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        {tabs.map(([k, label, Icon]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`px-3.5 py-2 rounded-xl font-bold border inline-flex items-center gap-1.5 ${tab === k ? 'bg-slate-900 text-amber-400 border-slate-900' : 'bg-white text-slate-700 border-slate-200'}`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>

      {tab === 'stock' && <StockTab linen={linen} others={others} isManager={isManager} busy={busy} run={run} />}
      {tab === 'rooms' && <RoomsTab linen={linen} rooms={roomList} busy={busy} run={run} />}
      {tab === 'send' && (
        <SendTab linen={linen} allowed={allowed} suppliers={suppliers} staffNames={staffNames} busy={busy} run={run} onSent={() => setTab('batches')} />
      )}
      {tab === 'batches' && (
        <BatchesTab batches={batches} expenseById={expenseById} canPay={canPay} busy={busy} setBusy={setBusy} run={run} hotelId={hotelId} />
      )}
    </div>
  );
}

type Run = (action: string, body: Record<string, any>, ok: string) => Promise<any | null>;

// ------------------------------------------------------------------ stock

function StockTab({ linen, others, isManager, busy, run }: { linen: InventoryProduct[]; others: InventoryProduct[]; isManager: boolean; busy: boolean; run: Run }) {
  const [setupId, setSetupId] = useState('');
  const [open, setOpen] = useState<Record<string, string>>({});
  const [fix, setFix] = useState<{ productId: string; kind: 'adjust' | 'writeoff'; from: LinenLocation; to: LinenLocation; qty: string; reason: string } | null>(null);
  const setupProduct = others.find((p) => p.id === setupId);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-xs" id="linen-stock-table">
          <thead>
            <tr className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500 border-b border-slate-200">
              <th className="py-3 px-4">Linen item</th>
              {LINEN_LOCATIONS.map((l) => (
                <th key={l} className="py-3 px-3 text-right">
                  {LINEN_LOCATION_LABEL[l]}
                </th>
              ))}
              <th className="py-3 px-3 text-right">Total</th>
              {isManager && <th className="py-3 px-3" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {linen.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-8 text-center text-slate-400">
                  No linen items yet. {isManager ? 'Choose an inventory item below and turn on linen tracking.' : 'Ask a manager to set up linen items.'}
                </td>
              </tr>
            ) : (
              linen.map((p) => {
                const s = linenStockOf(p);
                return (
                  <tr key={p.id} data-product={p.id}>
                    <td className="py-3 px-4 font-bold text-slate-900">
                      {p.name}
                      <div className="text-[10px] text-slate-400 font-normal">{p.code}</div>
                    </td>
                    {LINEN_LOCATIONS.map((l) => (
                      <td key={l} className={`py-3 px-3 text-right font-bold ${l === 'clean' ? 'text-emerald-700' : l === 'damaged' || l === 'missing' ? 'text-rose-700' : 'text-slate-700'}`} data-loc={l}>
                        {s[l]}
                      </td>
                    ))}
                    <td className="py-3 px-3 text-right font-extrabold" data-loc="total">
                      {linenTotal(s)}
                    </td>
                    {isManager && (
                      <td className="py-3 px-3 whitespace-nowrap">
                        <button type="button" className="text-blue-700 font-bold mr-2" onClick={() => setFix({ productId: p.id, kind: 'adjust', from: 'damaged', to: 'clean', qty: '', reason: '' })}>
                          Move
                        </button>
                        <button type="button" className="text-rose-700 font-bold" onClick={() => setFix({ productId: p.id, kind: 'writeoff', from: 'damaged', to: 'clean', qty: '', reason: '' })}>
                          Write off
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {fix && (
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm grid sm:grid-cols-5 gap-2 items-end text-xs" id="linen-fix-form">
          <div className="sm:col-span-5 font-bold text-slate-900">
            {fix.kind === 'adjust' ? 'Move pieces (e.g. repaired damaged → clean, missing found)' : 'Write off damaged / missing pieces (they leave the stock)'}:{' '}
            {linen.find((p) => p.id === fix.productId)?.name}
          </div>
          <label>
            From
            <select className={input} value={fix.from} onChange={(e) => setFix({ ...fix, from: e.target.value as LinenLocation })}>
              {(fix.kind === 'adjust' ? (['clean', 'dirty', 'damaged', 'missing'] as LinenLocation[]) : (['damaged', 'missing'] as LinenLocation[])).map((l) => (
                <option key={l} value={l}>
                  {LINEN_LOCATION_LABEL[l]}
                </option>
              ))}
            </select>
          </label>
          {fix.kind === 'adjust' && (
            <label>
              To
              <select className={input} value={fix.to} onChange={(e) => setFix({ ...fix, to: e.target.value as LinenLocation })}>
                {(['clean', 'dirty', 'damaged', 'missing'] as LinenLocation[]).map((l) => (
                  <option key={l} value={l}>
                    {LINEN_LOCATION_LABEL[l]}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Pieces
            <input className={input} type="number" min={1} value={fix.qty} onChange={(e) => setFix({ ...fix, qty: e.target.value })} />
          </label>
          <label className={fix.kind === 'adjust' ? '' : 'sm:col-span-2'}>
            Reason *
            <input className={input} value={fix.reason} onChange={(e) => setFix({ ...fix, reason: e.target.value })} placeholder="e.g. stitched and usable" />
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              className={`${btn} bg-slate-900 text-amber-400`}
              onClick={async () => {
                const ok = await run(
                  fix.kind,
                  { productId: fix.productId, from: fix.from, to: fix.to, qty: toInt(fix.qty), reason: fix.reason },
                  fix.kind === 'adjust' ? 'Linen moved.' : 'Linen written off.'
                );
                if (ok) setFix(null);
              }}
            >
              Save
            </button>
            <button type="button" className={`${btn} bg-slate-100`} onClick={() => setFix(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {isManager && (
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-3 text-xs" id="linen-setup">
          <div className="font-bold text-slate-900">Set up a linen item (uses your existing inventory item)</div>
          <div className="grid sm:grid-cols-6 gap-2 items-end">
            <label className="sm:col-span-2">
              Inventory item
              <select className={input} value={setupId} onChange={(e) => { setSetupId(e.target.value); setOpen({}); }} id="linen-setup-product">
                <option value="">Choose…</option>
                {others.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.currentStock} {p.unit})
                  </option>
                ))}
              </select>
            </label>
            {(['clean', 'inRooms', 'dirty', 'damaged'] as const).map((l) => (
              <label key={l}>
                {LINEN_LOCATION_LABEL[l]}
                <input
                  className={input}
                  type="number"
                  min={0}
                  data-open={l}
                  placeholder={l === 'clean' && setupProduct ? String(setupProduct.currentStock) : '0'}
                  value={open[l] ?? ''}
                  onChange={(e) => setOpen({ ...open, [l]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-slate-500">
              Count where the pieces are today. If Clean is left empty, the rest of the item's current stock is counted as Clean.
            </span>
            <button
              type="button"
              disabled={busy || !setupId}
              className={`${btn} bg-emerald-600 text-white`}
              id="linen-setup-save"
              onClick={async () => {
                const opening: Record<string, number> = {};
                for (const [k, v] of Object.entries(open)) if (v !== '') opening[k] = Math.max(0, Math.floor(Number(v) || 0));
                const ok = await run('setup', { productId: setupId, tracked: true, opening }, 'Linen tracking turned on.');
                if (ok) {
                  setSetupId('');
                  setOpen({});
                }
              }}
            >
              Turn on linen tracking
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ rooms

function ItemQtyRows({ linen, qty, setQty, max }: { linen: InventoryProduct[]; qty: Record<string, string>; setQty: (q: Record<string, string>) => void; max: (p: InventoryProduct) => number }) {
  return (
    <div className="space-y-2">
      {linen.map((p) => (
        <div key={p.id} className="flex items-center gap-2" data-item={p.id}>
          <span className="flex-1 font-bold text-slate-800">{p.name}</span>
          <span className="text-slate-400 w-24 text-right">available {max(p)}</span>
          <input
            type="number"
            min={0}
            max={max(p)}
            value={qty[p.id] ?? ''}
            onChange={(e) => setQty({ ...qty, [p.id]: e.target.value })}
            className="w-20 px-2 py-1.5 rounded-lg border border-slate-200 font-bold"
            placeholder="0"
          />
        </div>
      ))}
    </div>
  );
}

const itemsFrom = (qty: Record<string, string>) =>
  Object.entries(qty)
    .map(([productId, v]) => ({ productId, qty: toInt(v) }))
    .filter((i) => i.qty > 0);

function RoomsTab({ linen, rooms, busy, run }: { linen: InventoryProduct[]; rooms: Array<{ number: string; status: string }>; busy: boolean; run: Run }) {
  const [room, setRoom] = useState('');
  const [mode, setMode] = useState<'collect' | 'issue'>('collect');
  const [qty, setQty] = useState<Record<string, string>>({});
  if (!linen.length) return <div className="bg-white p-6 rounded-2xl border text-xs text-slate-500">Set up linen items first (Linen Stock tab).</div>;
  const max = (p: InventoryProduct) => {
    const s = linenStockOf(p);
    return mode === 'issue' ? s.clean : (room ? s.byRoom[room] || 0 : 0) + unassignedInRooms(s);
  };
  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3 text-xs max-w-2xl" id="linen-rooms">
      <div className="flex gap-2">
        {([
          ['collect', 'Collect dirty linen from room'],
          ['issue', 'Place clean linen in room'],
        ] as const).map(([k, label]) => (
          <button key={k} type="button" onClick={() => { setMode(k); setQty({}); }} className={`${btn} ${mode === k ? 'bg-slate-900 text-amber-400' : 'bg-slate-100 text-slate-700'}`}>
            {label}
          </button>
        ))}
      </div>
      <label className="block">
        Room *
        <select className={input} value={room} onChange={(e) => setRoom(e.target.value)} id="linen-room">
          <option value="">Choose room…</option>
          {rooms.map((r) => (
            <option key={r.number} value={r.number}>
              {r.number} {r.status ? `(${r.status})` : ''}
            </option>
          ))}
        </select>
      </label>
      <ItemQtyRows linen={linen} qty={qty} setQty={setQty} max={max} />
      <p className="text-slate-500">
        {mode === 'collect'
          ? 'Collected pieces move from the room to Dirty Stock and can then be sent to the laundry. Linen still in a room cannot be sent.'
          : 'Pieces move from Clean Stock to the room.'}
      </p>
      <button
        type="button"
        disabled={busy || !room}
        className={`${btn} bg-emerald-600 text-white w-full py-2.5`}
        id="linen-room-save"
        onClick={async () => {
          const items = itemsFrom(qty);
          if (!items.length) return showToast('Enter at least one quantity.', 'error');
          const ok = await run(mode, { roomNumber: room, items }, mode === 'collect' ? `Room ${room}: dirty linen collected.` : `Room ${room}: clean linen placed.`);
          if (ok) setQty({});
        }}
      >
        {mode === 'collect' ? 'Save collection' : 'Save placement'}
      </button>
    </div>
  );
}

// ------------------------------------------------------------------ send

function SendTab({
  linen,
  allowed,
  suppliers,
  staffNames,
  busy,
  run,
  onSent,
}: {
  linen: InventoryProduct[];
  allowed: LinenLaundryType[];
  suppliers: InventorySupplier[];
  staffNames: string[];
  busy: boolean;
  run: Run;
  onSent: () => void;
}) {
  const [type, setType] = useState<LinenLaundryType>(allowed[0]);
  const [vendorId, setVendorId] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [staffName, setStaffName] = useState('');
  const [qty, setQty] = useState<Record<string, string>>({});
  const [rate, setRate] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState('');
  if (!linen.length) return <div className="bg-white p-6 rounded-2xl border text-xs text-slate-500">Set up linen items first (Linen Stock tab).</div>;
  const estimate = linen.reduce((s, p) => s + toInt(qty[p.id] || '') * (Number(rate[p.id]) || 0), 0);
  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3 text-xs max-w-2xl" id="linen-send">
      {allowed.length > 1 && (
        <div className="flex gap-2">
          {allowed.map((t) => (
            <button key={t} type="button" onClick={() => setType(t)} className={`${btn} ${type === t ? 'bg-slate-900 text-amber-400' : 'bg-slate-100 text-slate-700'}`} data-type={t}>
              {t === 'In-House' ? <Building2 className="w-3.5 h-3.5 inline mr-1" /> : <Truck className="w-3.5 h-3.5 inline mr-1" />}
              {t === 'In-House' ? 'In-House Laundry' : 'Outside Laundry'}
            </button>
          ))}
        </div>
      )}
      {type === 'Outside' ? (
        <div className="grid sm:grid-cols-2 gap-2">
          <label>
            Vendor (from Inventory → Suppliers)
            <select className={input} value={vendorId} onChange={(e) => setVendorId(e.target.value)} id="linen-vendor-id">
              <option value="">Other / type name →</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          {!vendorId && (
            <label>
              Vendor name *
              <input className={input} value={vendorName} onChange={(e) => setVendorName(e.target.value)} placeholder="e.g. City Dhobi Ghat" id="linen-vendor-name" />
            </label>
          )}
        </div>
      ) : (
        <label className="block">
          Staff who will wash *
          <input className={input} list="linen-staff" value={staffName} onChange={(e) => setStaffName(e.target.value)} placeholder="Choose or type a name" id="linen-staff-name" />
          <datalist id="linen-staff">
            {staffNames.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </label>
      )}
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase text-slate-500">
          <span className="flex-1">Item (from Dirty Stock)</span>
          <span className="w-24 text-right">Dirty</span>
          <span className="w-20">Send</span>
          {type === 'Outside' && <span className="w-20">₹ / piece</span>}
        </div>
        {linen.map((p) => (
          <div key={p.id} className="flex items-center gap-2" data-item={p.id}>
            <span className="flex-1 font-bold text-slate-800">{p.name}</span>
            <span className="text-slate-400 w-24 text-right">{linenStockOf(p).dirty}</span>
            <input type="number" min={0} max={linenStockOf(p).dirty} value={qty[p.id] ?? ''} onChange={(e) => setQty({ ...qty, [p.id]: e.target.value })} className="w-20 px-2 py-1.5 rounded-lg border border-slate-200 font-bold" placeholder="0" />
            {type === 'Outside' && (
              <input type="number" min={0} value={rate[p.id] ?? ''} onChange={(e) => setRate({ ...rate, [p.id]: e.target.value })} className="w-20 px-2 py-1.5 rounded-lg border border-slate-200" placeholder="0" />
            )}
          </div>
        ))}
      </div>
      <label className="block">
        Notes
        <input className={input} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. 2 bedsheets have stains" />
      </label>
      {type === 'Outside' && estimate > 0 && <div className="text-slate-600">Estimated bill: {inr(estimate)} (confirm the real bill when it comes).</div>}
      <button
        type="button"
        disabled={busy}
        className={`${btn} bg-slate-900 text-amber-400 w-full py-2.5`}
        id="linen-send-save"
        onClick={async () => {
          const items = itemsFrom(qty);
          if (!items.length) return showToast('Enter how many pieces to send.', 'error');
          const ratePerPiece: Record<string, number> = {};
          for (const i of items) if (Number(rate[i.productId]) > 0) ratePerPiece[i.productId] = Number(rate[i.productId]);
          const ok = await run(
            'send',
            { laundryType: type, vendorId: vendorId || undefined, vendorName, assignedStaff: staffName, items, ratePerPiece, notes },
            `Sent to ${type === 'Outside' ? 'outside laundry' : 'in-house laundry'}.`
          );
          if (ok) {
            setQty({});
            setRate({});
            setNotes('');
            onSent();
          }
        }}
      >
        Send to laundry
      </button>
    </div>
  );
}

// ------------------------------------------------------------------ batches

function BatchesTab({
  batches,
  expenseById,
  canPay,
  busy,
  setBusy,
  run,
  hotelId,
}: {
  batches: LaundryOrder[];
  expenseById: Map<string, Expense>;
  canPay: boolean;
  busy: boolean;
  setBusy: (b: boolean) => void;
  run: Run;
  hotelId: string;
}) {
  const [show, setShow] = useState<'open' | 'all'>('open');
  const [receiving, setReceiving] = useState<string | null>(null);
  const [recv, setRecv] = useState<Record<string, { clean: string; damaged: string; missing: string }>>({});
  const [costing, setCosting] = useState<string | null>(null);
  const [cost, setCost] = useState({ amount: '', billNumber: '', notes: '', paidNow: false, paymentMethod: 'Cash' });
  const [paying, setPaying] = useState<string | null>(null);
  const [pay, setPay] = useState({ amount: '', paymentMethod: 'Cash' });
  const list = show === 'open' ? batches.filter((b) => linenBatchPending(b) > 0 || !(b as any).expenseId) : batches;

  const payVendor = async (exp: Expense) => {
    setBusy(true);
    try {
      const res = await callAuthoritativeBillingApi(
        `/api/finance/expenses/${encodeURIComponent(exp.id)}/pay`,
        { hotelId, amount: Number(pay.amount) || undefined, paymentMethod: pay.paymentMethod, paymentSource: pay.paymentMethod === 'Cash' ? 'Cash Drawer' : 'Bank Account', requestId: generateIdempotencyKey('LPAY') }
      );
      publishAuthoritativeStatePatch({ hotelId, stateRevision: res?.stateRevision, mergeMode: 'upsert', expenses: res?.expense ? [res.expense] : undefined });
      showToast(`Paid. Remaining ${inr(res?.expense?.outstandingAmount || 0)}.`, 'success');
      setPaying(null);
    } catch (err) {
      showToast(errText(err), 'error', 7000);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden text-xs" id="linen-batches">
      <div className="flex items-center gap-2 p-3 border-b border-slate-100">
        {(['open', 'all'] as const).map((k) => (
          <button key={k} type="button" onClick={() => setShow(k)} className={`px-3 py-1.5 rounded-lg font-bold ${show === k ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}>
            {k === 'open' ? 'Open (pending or bill not entered)' : 'All batches'}
          </button>
        ))}
      </div>
      {list.length === 0 && <div className="p-8 text-center text-slate-400">No laundry batches here.</div>}
      <div className="divide-y divide-slate-100">
        {list.map((b) => {
          const items: LinenBatchItem[] = (b as any).linenItems || [];
          const pending = linenBatchPending(b);
          const exp = (b as any).expenseId ? expenseById.get((b as any).expenseId) : undefined;
          const type: LinenLaundryType = (b as any).laundryType === 'Outside' ? 'Outside' : 'In-House';
          return (
            <div key={b.id} className="p-4 space-y-2" data-batch={b.orderNumber}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold text-slate-900">{b.orderNumber}</span>
                <span className={`px-2 py-0.5 rounded-full font-bold ${type === 'Outside' ? 'bg-blue-100 text-blue-800' : 'bg-violet-100 text-violet-800'}`}>
                  {type === 'Outside' ? `Outside: ${b.vendorName}` : `In-House${(b as any).assignedStaff ? ` · ${(b as any).assignedStaff}` : ''}`}
                </span>
                <span className={`px-2 py-0.5 rounded-full font-bold ${pending ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`} data-status>
                  {pending ? `${b.linenStatus === 'Partially Returned' ? 'Partly back' : 'Sent'} · ${pending} pending` : 'All back'}
                </span>
                {type === 'In-House' && pending > 0 && <span className="text-slate-500">Stage: {(b as any).stage || 'Sent'}</span>}
                <span className="text-slate-400 ml-auto">{b.date}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {items.map((i) => (
                  <span key={i.productId} className="px-2 py-1 rounded-lg bg-slate-50 border border-slate-100">
                    <b>{i.name}</b>: sent {i.quantity}, clean {i.cleanQty || 0}
                    {i.damagedQty ? `, damaged ${i.damagedQty}` : ''}
                    {i.missingQty ? `, missing ${i.missingQty}` : ''}
                    {linenItemPending(i) ? `, pending ${linenItemPending(i)}` : ''}
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {exp ? (
                  <span className="px-2 py-1 rounded-lg bg-slate-100 font-bold" data-expense>
                    <Wallet className="w-3.5 h-3.5 inline mr-1" />
                    {exp.expenseNo}: {inr(exp.amount)} · paid {inr(exp.amountPaid || 0)} · due {inr(exp.outstandingAmount ?? exp.amount)} · {exp.approvalStatus || exp.status}
                  </span>
                ) : (
                  <span className="text-slate-500">{(b as any).estimatedAmount > 0 ? `Estimate ${inr((b as any).estimatedAmount)}; bill not entered yet.` : 'Bill / cost not entered yet.'}</span>
                )}
                <span className="flex-1" />
                {type === 'In-House' && pending > 0 && (
                  <select
                    className="px-2 py-1.5 rounded-lg border border-slate-200"
                    value={(b as any).stage || 'Sent'}
                    disabled={busy}
                    onChange={(e) => run('stage', { orderId: b.id, stage: e.target.value, assignedStaff: (b as any).assignedStaff }, `${b.orderNumber}: ${e.target.value}.`)}
                    aria-label="Washing stage"
                  >
                    {IN_HOUSE_STAGES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                )}
                {pending > 0 && (
                  <button
                    type="button"
                    className={`${btn} bg-emerald-600 text-white`}
                    onClick={() => {
                      setReceiving(receiving === b.id ? null : b.id);
                      setRecv(Object.fromEntries(items.map((i) => [i.productId, { clean: String(linenItemPending(i)), damaged: '', missing: '' }])));
                    }}
                  >
                    <PackageCheck className="w-3.5 h-3.5 inline mr-1" /> Receive
                  </button>
                )}
                {!exp && (
                  <button type="button" className={`${btn} bg-slate-900 text-amber-400`} onClick={() => { setCosting(costing === b.id ? null : b.id); setCost({ amount: String((b as any).estimatedAmount || ''), billNumber: '', notes: '', paidNow: false, paymentMethod: 'Cash' }); }}>
                    {type === 'Outside' ? 'Enter vendor bill' : 'Record laundry cost'}
                  </button>
                )}
                {exp && canPay && (Number(exp.outstandingAmount ?? exp.amount) || 0) > 0 && (exp.approvalStatus || exp.status) === 'Approved' && (
                  <button type="button" className={`${btn} bg-blue-600 text-white`} onClick={() => { setPaying(paying === b.id ? null : b.id); setPay({ amount: String(exp.outstandingAmount ?? exp.amount), paymentMethod: 'Cash' }); }}>
                    Pay
                  </button>
                )}
              </div>

              {receiving === b.id && (
                <div className="bg-emerald-50/50 border border-emerald-100 rounded-xl p-3 space-y-2" data-receive-form>
                  <div className="grid grid-cols-5 gap-2 text-[10px] font-bold uppercase text-slate-500">
                    <span className="col-span-2">Item</span>
                    <span>Clean</span>
                    <span>Damaged</span>
                    <span>Missing</span>
                  </div>
                  {items.filter((i) => linenItemPending(i) > 0).map((i) => (
                    <div key={i.productId} className="grid grid-cols-5 gap-2 items-center" data-item={i.productId}>
                      <span className="col-span-2 font-bold">
                        {i.name} <span className="text-slate-400 font-normal">({linenItemPending(i)} pending)</span>
                      </span>
                      {(['clean', 'damaged', 'missing'] as const).map((k) => (
                        <input
                          key={k}
                          type="number"
                          min={0}
                          data-field={k}
                          value={recv[i.productId]?.[k] ?? ''}
                          onChange={(e) => setRecv({ ...recv, [i.productId]: { ...(recv[i.productId] || { clean: '', damaged: '', missing: '' }), [k]: e.target.value } })}
                          className="px-2 py-1.5 rounded-lg border border-slate-200 font-bold"
                          placeholder="0"
                        />
                      ))}
                    </div>
                  ))}
                  <button
                    type="button"
                    disabled={busy}
                    className={`${btn} bg-emerald-600 text-white`}
                    data-receive-save
                    onClick={async () => {
                      const rows = Object.entries(recv).map(([productId, v]) => ({ productId, cleanQty: toInt(v.clean), damagedQty: toInt(v.damaged), missingQty: toInt(v.missing) }));
                      const ok = await run('receive', { orderId: b.id, items: rows }, `${b.orderNumber}: received.`);
                      if (ok) setReceiving(null);
                    }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" /> Save receipt
                  </button>
                </div>
              )}

              {costing === b.id && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 grid sm:grid-cols-4 gap-2 items-end" data-cost-form>
                  <label>
                    Amount ₹ *
                    <input className={input} type="number" min={0} value={cost.amount} onChange={(e) => setCost({ ...cost, amount: e.target.value })} data-field="amount" />
                  </label>
                  {type === 'Outside' && (
                    <label>
                      Vendor bill no.
                      <input className={input} value={cost.billNumber} onChange={(e) => setCost({ ...cost, billNumber: e.target.value })} />
                    </label>
                  )}
                  <label className={type === 'Outside' ? '' : 'sm:col-span-2'}>
                    Notes
                    <input className={input} value={cost.notes} onChange={(e) => setCost({ ...cost, notes: e.target.value })} placeholder={type === 'Outside' ? '' : 'e.g. detergent, electricity, staff overtime'} />
                  </label>
                  {canPay && (
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={cost.paidNow} onChange={(e) => setCost({ ...cost, paidNow: e.target.checked })} /> Paid now
                      {cost.paidNow && (
                        <select className="px-2 py-1 rounded-lg border" value={cost.paymentMethod} onChange={(e) => setCost({ ...cost, paymentMethod: e.target.value })}>
                          {['Cash', 'UPI', 'Bank Transfer', 'Card'].map((m) => (
                            <option key={m}>{m}</option>
                          ))}
                        </select>
                      )}
                    </label>
                  )}
                  <div className="sm:col-span-4 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      className={`${btn} bg-slate-900 text-amber-400`}
                      data-cost-save
                      onClick={async () => {
                        const ok = await run(
                          'cost',
                          { orderId: b.id, amount: Number(cost.amount), billNumber: cost.billNumber, notes: cost.notes, paidNow: cost.paidNow, paymentMethod: cost.paymentMethod },
                          'Laundry expense added to Finance.'
                        );
                        if (ok) setCosting(null);
                      }}
                    >
                      Confirm cost (adds a Laundry expense in Finance)
                    </button>
                    {!canPay && <span className="text-slate-500">A manager / accounts will approve and pay it in Finance.</span>}
                  </div>
                </div>
              )}

              {paying === b.id && exp && (
                <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-3 flex flex-wrap items-end gap-2" data-pay-form>
                  <label>
                    Pay ₹
                    <input className={input} type="number" min={0} value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} />
                  </label>
                  <label>
                    Mode
                    <select className={input} value={pay.paymentMethod} onChange={(e) => setPay({ ...pay, paymentMethod: e.target.value })}>
                      {['Cash', 'UPI', 'Bank Transfer', 'Card'].map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                    </select>
                  </label>
                  <button type="button" disabled={busy} className={`${btn} bg-blue-600 text-white`} onClick={() => payVendor(exp)} data-pay-save>
                    Save payment
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
