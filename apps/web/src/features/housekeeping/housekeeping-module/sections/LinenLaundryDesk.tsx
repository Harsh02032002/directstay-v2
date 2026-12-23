import React, { useMemo, useState } from 'react';
import { Truck, PackageCheck, Plus, Trash2, Undo2 } from 'lucide-react';
import type { LaundryOrder, LaundryOrderItem } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { formatCurrency } from '../../../../shared/lib/formatters';

/**
 * Hotel linen sent to an outside laundry vendor (e.g. 50 bedsheets):
 * record what went out, then receive it back (fully or in parts).
 * Nothing is charged to a guest folio.
 */
const COMMON_LINEN = ['Bedsheet', 'Pillow Cover', 'Bath Towel', 'Hand Towel', 'Blanket', 'Duvet Cover', 'Bath Mat', 'Curtain', 'Table Cloth', 'Napkin'];

type Row = { name: string; qty: string };

const sentOf = (i: LaundryOrderItem) => Math.max(0, Number(i.quantity) || 0);
const backOf = (i: LaundryOrderItem) => Math.min(sentOf(i), Math.max(0, Number(i.returnedQty) || 0));
const pendingOf = (o: LaundryOrder) => (o.items || []).reduce((s, i) => s + (sentOf(i) - backOf(i)), 0);
const nowIst = () => new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

export interface LinenLaundryDeskProps {
  orders: LaundryOrder[];
  onSave: (next: LaundryOrder[]) => void;
  handledBy?: string;
  onAudit?: (action: string, details: string) => void;
  /** false: only earlier batches can be received back (new batches go through the linen stock desk). */
  allowNew?: boolean;
}

export const LinenLaundryDesk: React.FC<LinenLaundryDeskProps> = ({ orders, onSave, handledBy, onAudit, allowNew = true }) => {
  const linen = useMemo(
    () =>
      orders
        .filter((o) => o.orderType === 'Hotel Linen Laundry')
        .sort((a, b) => String(b.createdAt || b.id).localeCompare(String(a.createdAt || a.id))),
    [orders]
  );
  const [vendor, setVendor] = useState('');
  const [rows, setRows] = useState<Row[]>([{ name: 'Bedsheet', qty: '' }]);
  const [charge, setCharge] = useState('');
  const [notes, setNotes] = useState('');
  const [show, setShow] = useState<'pending' | 'all'>('pending');
  const [receiving, setReceiving] = useState<string | null>(null);
  const [recvQty, setRecvQty] = useState<Record<string, string>>({});

  const vendors = useMemo(() => [...new Set(linen.map((o) => o.vendorName).filter(Boolean) as string[])], [linen]);
  const pendingByItem = useMemo(() => {
    const m = new Map<string, number>();
    linen.forEach((o) => (o.items || []).forEach((i) => {
      const p = sentOf(i) - backOf(i);
      if (p > 0) m.set(i.name, (m.get(i.name) || 0) + p);
    }));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [linen]);
  const totalPending = pendingByItem.reduce((s, [, n]) => s + n, 0);
  const visible = show === 'pending' ? linen.filter((o) => pendingOf(o) > 0) : linen;

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const items = rows
      .map((r) => ({ name: r.name.trim(), qty: Math.floor(Number(r.qty)) }))
      .filter((r) => r.name && r.qty > 0);
    if (!vendor.trim()) return showToast('Enter the laundry vendor name.', 'error');
    if (items.length === 0) return showToast('Add at least one item with a quantity.', 'error');
    const amount = Math.max(0, Number(charge) || 0);
    const id = `LNL-${Date.now()}`;
    const order: LaundryOrder = {
      id,
      orderNumber: `LIN-${String(linen.length + 1).padStart(4, '0')}`,
      orderType: 'Hotel Linen Laundry',
      vendorName: vendor.trim(),
      items: items.map((r, i) => ({ itemId: `${id}-${i}`, name: r.name, unitPrice: 0, quantity: r.qty, total: 0, returnedQty: 0 })),
      totalAmount: amount,
      paymentStatus: 'Pending',
      deliveryStatus: 'In Wash',
      linenStatus: 'Sent',
      date: nowIst(),
      createdAt: new Date().toISOString(),
      notes: notes.trim() || undefined,
      handledBy: handledBy || 'Housekeeping',
    };
    onSave([order, ...orders]);
    const summary = items.map((r) => `${r.qty} ${r.name}`).join(', ');
    onAudit?.('Linen Sent to Laundry', `${order.orderNumber}: ${summary} → ${order.vendorName}`);
    showToast(`Sent to ${order.vendorName}: ${summary}`, 'success');
    setRows([{ name: 'Bedsheet', qty: '' }]);
    setCharge('');
    setNotes('');
  };

  const openReceive = (o: LaundryOrder) => {
    setReceiving(o.id);
    setRecvQty(Object.fromEntries((o.items || []).map((i) => [i.itemId, String(sentOf(i) - backOf(i))])));
  };

  const receive = (o: LaundryOrder) => {
    let got = 0;
    const items = (o.items || []).map((i) => {
      const add = Math.max(0, Math.min(sentOf(i) - backOf(i), Math.floor(Number(recvQty[i.itemId]) || 0)));
      got += add;
      return { ...i, returnedQty: backOf(i) + add };
    });
    if (got === 0) return showToast('Enter how many pieces came back.', 'error');
    const pending = items.reduce((s, i) => s + (sentOf(i) - backOf(i)), 0);
    const next: LaundryOrder = {
      ...o,
      items,
      linenStatus: pending === 0 ? 'Returned' : 'Partially Returned',
      deliveryStatus: pending === 0 ? 'Delivered' : 'In Wash',
      lastReturnedAt: nowIst(),
    };
    onSave(orders.map((x) => (x.id === o.id ? next : x)));
    onAudit?.('Linen Received from Laundry', `${o.orderNumber}: ${got} pieces back, ${pending} still pending (${o.vendorName})`);
    showToast(pending === 0 ? `${o.orderNumber}: all pieces back.` : `${got} received, ${pending} still with laundry.`, 'success');
    setReceiving(null);
  };

  const deleteBatch = (o: LaundryOrder) => {
    if (!window.confirm(`Delete ${o.orderNumber}? Use this only for a wrong entry.`)) return;
    onSave(orders.filter((x) => x.id !== o.id));
    onAudit?.('Linen Laundry Entry Deleted', `${o.orderNumber} (${o.vendorName})`);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-slate-500">With laundry now</div>
          <div className="text-2xl font-extrabold text-blue-700" id="linen-pending-total">{totalPending} pcs</div>
        </div>
        <div className="sm:col-span-2 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-slate-500 mb-2">Pending by item</div>
          <div className="flex flex-wrap gap-2">
            {pendingByItem.length === 0 ? (
              <span className="text-xs text-slate-400">Nothing is pending. All linen is back.</span>
            ) : (
              pendingByItem.map(([name, n]) => (
                <span key={name} className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 text-xs font-bold">
                  {name}: {n}
                </span>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {allowNew && (
        <form onSubmit={send} className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3 h-fit text-xs">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Truck className="w-4 h-4 text-blue-600" /> Send Linen to Laundry
          </h3>
          <div>
            <label className="block font-bold text-slate-600 mb-1">Laundry vendor *</label>
            <input id="linen-vendor" list="linen-vendors" value={vendor} onChange={(e) => setVendor(e.target.value)} placeholder="e.g., City Dhobi Ghat" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
            <datalist id="linen-vendors">{vendors.map((v) => <option key={v} value={v} />)}</datalist>
          </div>
          <div className="space-y-2">
            <label className="block font-bold text-slate-600">Items and quantity *</label>
            <datalist id="linen-items">{COMMON_LINEN.map((v) => <option key={v} value={v} />)}</datalist>
            {rows.map((r, idx) => (
              <div key={idx} className="flex gap-2">
                <input list="linen-items" value={r.name} onChange={(e) => setRows(rows.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))} placeholder="Item" className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200" />
                <input type="number" min={1} value={r.qty} onChange={(e) => setRows(rows.map((x, i) => (i === idx ? { ...x, qty: e.target.value } : x)))} placeholder="Qty" className="w-20 px-3 py-2 rounded-xl border border-slate-200 font-bold" />
                {rows.length > 1 && (
                  <button type="button" onClick={() => setRows(rows.filter((_, i) => i !== idx))} className="px-2 text-red-500" aria-label="Remove item">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
            <button type="button" onClick={() => setRows([...rows, { name: '', qty: '' }])} className="text-blue-700 font-bold flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" /> Add item
            </button>
          </div>
          <div>
            <label className="block font-bold text-slate-600 mb-1">Laundry bill (₹, optional)</label>
            <input type="number" min={0} value={charge} onChange={(e) => setCharge(e.target.value)} placeholder="0" className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold" />
          </div>
          <div>
            <label className="block font-bold text-slate-600 mb-1">Notes</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g., 2 bedsheets have stains" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
          </div>
          <button type="submit" className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold cursor-pointer">
            Send to Laundry
          </button>
        </form>
        )}

        <div className={`${allowNew ? 'lg:col-span-2' : 'lg:col-span-3'} bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden`}>
          <div className="flex items-center gap-2 p-3 border-b border-slate-100 text-xs">
            {(['pending', 'all'] as const).map((k) => (
              <button key={k} type="button" onClick={() => setShow(k)} className={`px-3 py-1.5 rounded-lg font-bold ${show === k ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}>
                {k === 'pending' ? 'With laundry' : 'All batches'}
              </button>
            ))}
          </div>
          <div className="overflow-x-auto w-full">
            <table className="w-full min-w-[680px] text-left text-xs" id="linen-table">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500 border-b border-slate-200">
                  <th className="py-3 px-4">Batch</th>
                  <th className="py-3 px-4">Vendor</th>
                  <th className="py-3 px-4">Items (sent / back)</th>
                  <th className="py-3 px-4">Pending</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      {show === 'pending' ? 'No linen is with the laundry right now.' : 'No linen sent to laundry yet.'}
                    </td>
                  </tr>
                ) : (
                  visible.map((o) => {
                    const pending = pendingOf(o);
                    const isRecv = receiving === o.id;
                    return (
                      <tr key={o.id} className="align-top">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-bold">{o.orderNumber}</div>
                          <div className="text-[11px] text-slate-500">Sent {o.date}</div>
                          {o.lastReturnedAt && <div className="text-[11px] text-emerald-700">Last back {o.lastReturnedAt}</div>}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold">{o.vendorName || '-'}</div>
                          {o.totalAmount > 0 && <div className="text-[11px] text-slate-500">Bill {formatCurrency(o.totalAmount)}</div>}
                          {o.notes && <div className="text-[11px] text-slate-500">{o.notes}</div>}
                        </td>
                        <td className="py-3 px-4 space-y-1">
                          {(o.items || []).map((i) => (
                            <div key={i.itemId} className="flex items-center gap-2">
                              <span className="font-semibold">{i.name}</span>
                              <span className="text-slate-500">{sentOf(i)} / {backOf(i)}</span>
                              {isRecv && sentOf(i) - backOf(i) > 0 && (
                                <input type="number" min={0} max={sentOf(i) - backOf(i)} value={recvQty[i.itemId] ?? ''} onChange={(e) => setRecvQty({ ...recvQty, [i.itemId]: e.target.value })} className="w-16 px-2 py-1 rounded-lg border border-slate-300 font-bold" aria-label={`${i.name} received`} />
                              )}
                            </div>
                          ))}
                        </td>
                        <td className="py-3 px-4 font-extrabold text-blue-700 whitespace-nowrap">{pending} pcs</td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${pending === 0 ? 'bg-emerald-100 text-emerald-900' : o.linenStatus === 'Partially Returned' ? 'bg-amber-100 text-amber-900' : 'bg-blue-100 text-blue-900'}`}>
                            {pending === 0 ? 'Returned' : o.linenStatus === 'Partially Returned' ? 'Partly back' : 'With laundry'}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-right space-x-1">
                          {pending > 0 && !isRecv && (
                            <button type="button" onClick={() => openReceive(o)} className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1">
                              <PackageCheck className="w-3.5 h-3.5" /> Receive
                            </button>
                          )}
                          {isRecv && (
                            <>
                              <button type="button" onClick={() => receive(o)} className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold">Save</button>
                              <button type="button" onClick={() => setReceiving(null)} className="px-2.5 py-1.5 rounded-lg bg-slate-100 font-bold inline-flex items-center gap-1">
                                <Undo2 className="w-3.5 h-3.5" /> Cancel
                              </button>
                            </>
                          )}
                          {!isRecv && (
                            <button type="button" onClick={() => deleteBatch(o)} className="px-2 py-1.5 text-red-500" aria-label="Delete entry">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
