import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { useDailyReport } from '../context';


export function DeviationAuditSection() {
  const { rooms, checkins, posOrders, posItems, activeRange } = useDailyReport();
  return (
    <>
      {/* ----------------- POINT 5: TARIFF & FOOD PRICE DEVIATION AUDIT IN DAILY SHIFT NIGHT AUDIT ----------------- */}
      {(() => {
        const shiftStays = checkins.filter(c => {
          const ci = String(c.checkInDate || '').slice(0, 10);
          const co = String((c.checkedOutDateTime || c.checkOutDate || ci)).slice(0, 10);
          return ci <= activeRange.end && co >= activeRange.start;
        });
        const roomDevs = shiftStays
          .map(c => {
            const rm = rooms.find(r => r.number === c.roomNumber);
            const std = Number(c.originalRate) > 0 ? Number(c.originalRate) : Number(rm?.rate || 0);
            const chg = Number(c.roomRate || 0);
            const nts = Math.max(
              1,
              Number(c.nights || c.stayNights) ||
                (c.checkInDate && c.checkOutDate
                  ? Math.max(1, Math.round((new Date(c.checkOutDate).getTime() - new Date(c.checkInDate).getTime()) / 86400000))
                  : 1)
            );
            const disc = Number(c.discount ?? c.discountAmount ?? 0);
            const perNightDiff = std > 0 ? chg - std : 0;
            const netVar = perNightDiff * nts - disc;
            return {
              id: c.id,
              guestName: c.guestName,
              roomNumber: c.roomNumber,
              nights: nts,
              std,
              chg,
              disc,
              perNightDiff,
              netVar,
              staffName: c.checkedInBy || 'Reception',
            };
          })
          .filter(d => Math.abs(d.perNightDiff) >= 0.5 || d.disc > 0);

        const shiftPos = posOrders.filter(o => {
          if (!o || o.status === 'Cancelled' || !o.date) return false;
          const d = String(o.date).slice(0, 10);
          return d >= activeRange.start && d <= activeRange.end;
        });
        const foodDevs = shiftPos.flatMap(o =>
          (o.items || [])
            .map(it => {
              const cat = posItems.find(p => p.id === it.itemId || p.name.trim().toLowerCase() === String(it.itemName || '').trim().toLowerCase());
              const fixedPrice = it.menuPrice !== undefined ? Number(it.menuPrice) : Number(cat?.price ?? it.price);
              const billedPrice = Number(it.price || 0);
              const lineDiff = (billedPrice - fixedPrice) * Number(it.quantity || 1);
              return {
                orderNumber: o.orderNumber,
                target: o.roomNumber ? `Room ${o.roomNumber}` : o.tableNo ? `Table ${o.tableNo}` : (o.guestName || 'Walk-in'),
                itemName: it.itemName,
                qty: Number(it.quantity || 1),
                fixedPrice,
                billedPrice,
                lineDiff,
                isWithoutGst: Boolean(o.isWithoutGst),
              };
            })
            .filter(f => Math.abs(f.billedPrice - f.fixedPrice) >= 0.5)
        );
        const nonGstKots = shiftPos.filter(o => o.isWithoutGst === true);

        return (
          <div className="bg-white border border-amber-300 rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="border-b border-amber-100 pb-3 flex flex-wrap justify-between items-center gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  Night Audit Deviation Report — Room Tariffs &amp; Food / KOT Prices
                </h3>
                <p className="text-[11px] text-slate-500">
                  Deviation from fixed room rack rates, additional check-in discounts, and fixed menu prices ({activeRange.start} to {activeRange.end}).
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs font-mono font-bold">
                <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                  Room Deviations: {roomDevs.length}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-orange-50 border border-orange-200 text-orange-900">
                  Food KOT Deviations: {foodDevs.length}
                </span>
                {nonGstKots.length > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">
                    GST-Excluded KOTs: {nonGstKots.length}
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
              <div>
                <h4 className="font-mono font-bold uppercase text-[10.5px] text-slate-700 mb-2">Room Tariff &amp; Discount Deviations</h4>
                {roomDevs.length === 0 ? (
                  <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 text-emerald-800 text-center">
                    ✓ No room tariff or discount deviations in this audit period.
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-xl overflow-x-auto">
                    <table className="w-full text-left text-[11px] divide-y divide-slate-200">
                      <thead className="bg-slate-50 font-mono uppercase text-[9.5px] font-bold text-slate-600">
                        <tr>
                          <th className="p-2">Guest / Room</th>
                          <th className="p-2 text-right">Fixed</th>
                          <th className="p-2 text-right">Charged</th>
                          <th className="p-2 text-right">Disc.</th>
                          <th className="p-2 text-right">Variance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {roomDevs.map(d => (
                          <tr key={d.id}>
                            <td className="p-2">
                              <div className="font-bold text-slate-900">{d.guestName} (Rm {d.roomNumber})</div>
                              <div className="text-[9.5px] font-mono text-slate-500">{d.nights}N • By: {d.staffName}</div>
                            </td>
                            <td className="p-2 text-right font-mono">₹{d.std}</td>
                            <td className="p-2 text-right font-mono font-bold">₹{d.chg}</td>
                            <td className="p-2 text-right font-mono text-amber-800">{d.disc > 0 ? `-₹${d.disc}` : '₹0'}</td>
                            <td className={`p-2 text-right font-mono font-bold ${d.netVar < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                              {d.netVar < 0 ? `-₹${Math.abs(d.netVar)}` : `+₹${d.netVar}`}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div>
                <h4 className="font-mono font-bold uppercase text-[10.5px] text-slate-700 mb-2">Food / KOT Price &amp; GST Deviations</h4>
                {foodDevs.length === 0 && nonGstKots.length === 0 ? (
                  <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 text-emerald-800 text-center">
                    ✓ No KOT food price deviations or GST exclusions in this audit period.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {foodDevs.length > 0 && (
                      <div className="border border-slate-200 rounded-xl overflow-x-auto">
                        <table className="w-full text-left text-[11px] divide-y divide-slate-200">
                          <thead className="bg-slate-50 font-mono uppercase text-[9.5px] font-bold text-slate-600">
                            <tr>
                              <th className="p-2">KOT / Item</th>
                              <th className="p-2 text-right">Menu</th>
                              <th className="p-2 text-right">Billed</th>
                              <th className="p-2 text-right">Variance</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {foodDevs.map((f, i) => (
                              <tr key={i}>
                                <td className="p-2">
                                  <div className="font-bold text-slate-900">{f.itemName} × {f.qty}</div>
                                  <div className="text-[9.5px] font-mono text-slate-500">#{f.orderNumber} • {f.target}</div>
                                </td>
                                <td className="p-2 text-right font-mono">₹{f.fixedPrice}</td>
                                <td className="p-2 text-right font-mono font-bold">₹{f.billedPrice}</td>
                                <td className={`p-2 text-right font-mono font-bold ${f.lineDiff < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                                  {f.lineDiff < 0 ? `-₹${Math.abs(f.lineDiff)}` : `+₹${f.lineDiff}`}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                    {nonGstKots.length > 0 && (
                      <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 font-mono text-[11px] space-y-1">
                        <div className="font-bold text-amber-900 text-[10px] uppercase">KOTs with GST Excluded (0%):</div>
                        {nonGstKots.map(k => (
                          <div key={k.id} className="flex justify-between">
                            <span>#{k.orderNumber} ({k.roomNumber ? `Rm ${k.roomNumber}` : k.tableNo ? `Tbl ${k.tableNo}` : 'Walk-in'})</span>
                            <span className="font-bold">₹{Number(k.grandTotal || 0).toLocaleString('en-IN')}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
}
