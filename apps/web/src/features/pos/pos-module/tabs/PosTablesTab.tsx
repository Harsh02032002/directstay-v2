import React from 'react';
import { Trash2, X, Pencil, Check } from 'lucide-react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { usePosModule } from '../context';

export const PosTablesTab: React.FC = () => {
  const {
    activeSubTab,
    onSubTabChange,
    setOrderType,
    setTableNumber,
    setCart,
    editingOrder,
    tableConfigs,
    editingTableOriginalNo,
    newTableNo,
    setNewTableNo,
    newTableFloor,
    setNewTableFloor,
    newTableCap,
    setNewTableCap,
    newTableStatus,
    setNewTableStatus,
    setSettleTable,
    setSettleAmount,
    getTableLiveStatus,
    resetBillingState,
    handleLoadOrderIntoTicket,
    handleStartEditTable,
    handleCancelEditTable,
    handleAddTable,
    handleRemoveTable,
  } = usePosModule();
  return (
    <>
      {activeSubTab === 'tables' && (
        <div className="space-y-4">
          <div
            className={`bg-white p-4 rounded-2xl border shadow-sm flex flex-wrap items-center justify-between gap-3 transition-all ${
              editingTableOriginalNo ? 'border-amber-400 ring-2 ring-amber-100' : 'border-slate-200/80'
            }`}
          >
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {editingTableOriginalNo
                  ? `Edit Restaurant Table: ${editingTableOriginalNo}`
                  : 'Restaurant Floor Tables (Available → Reserved → Occupied → Billing → Available)'}
              </h3>
              <p className="text-xs text-slate-500">
                {editingTableOriginalNo
                  ? 'Update Table Number, Seating Capacity, or Floor/Section and click Save Table.'
                  : '"Reserved" is shown only when an active Advance Restaurant Booking is allocated to that table today.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="text"
                value={newTableNo}
                onChange={(e) => setNewTableNo(e.target.value)}
                placeholder="Table # (e.g. T-09)"
                className="w-28 px-2.5 py-1.5 rounded-xl border border-slate-200 font-bold"
              />
              <input
                type="number"
                min={1}
                value={newTableCap}
                onChange={(e) => setNewTableCap(Math.max(1, Number(e.target.value) || 4))}
                placeholder="Seats"
                className="w-20 px-2.5 py-1.5 rounded-xl border border-slate-200 font-bold"
              />
              <input
                type="text"
                value={newTableFloor}
                onChange={(e) => setNewTableFloor(e.target.value)}
                placeholder="Floor / Zone (Main Hall)"
                className="w-36 px-2.5 py-1.5 rounded-xl border border-slate-200"
              />
              <select
                value={newTableStatus}
                onChange={(e) => setNewTableStatus(e.target.value as any)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white font-semibold"
              >
                <option value="Available">Available</option>
                <option value="Reserved">Reserved</option>
                <option value="Blocked">Blocked</option>
              </select>
              <button
                type="button"
                onClick={handleAddTable}
                className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                {editingTableOriginalNo ? (
                  <>
                    <Check className="w-3.5 h-3.5" /> Save Table
                  </>
                ) : (
                  '+ Add Table'
                )}
              </button>
              {editingTableOriginalNo && (
                <button
                  type="button"
                  onClick={handleCancelEditTable}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Cancel
                </button>
              )}
            </div>
          </div>

          {tableConfigs.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
              <div className="text-sm font-extrabold text-slate-900">
                No Restaurant Tables Configured Yet
              </div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Add your actual restaurant tables above (Table Number, Seating Capacity, Floor/Zone, and Status). All tables are saved directly to MongoDB and synced across POS Terminal &amp; Advance Food Booking.
              </p>
            </div>
          ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            {tableConfigs.map((tbl) => {
              const live = getTableLiveStatus(tbl.tableNumber);
              const isEditingThisTable = editingTableOriginalNo === tbl.tableNumber;
              return (
                <div
                  key={tbl.tableNumber}
                  onClick={() => {
                    if (live.openCheck && live.openCheck.orders.length > 0) {
                      handleLoadOrderIntoTicket(live.openCheck.orders[live.openCheck.orders.length - 1]);
                    }
                  }}
                  className={`p-4 rounded-2xl border text-left transition flex flex-col justify-between ${
                    isEditingThisTable ? 'ring-2 ring-amber-400 ' : ''
                  }${live.openCheck ? 'cursor-pointer ' : ''}${
                    live.status === 'Billing'
                      ? 'bg-purple-50 border-purple-300'
                      : live.status === 'Occupied'
                      ? 'bg-amber-50 border-amber-300'
                      : live.status === 'Reserved'
                      ? 'bg-blue-50 border-blue-300'
                      : 'bg-white border-slate-200 hover:border-emerald-400'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-base font-extrabold text-slate-900">{tbl.tableNumber}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStartEditTable(tbl);
                          }}
                          title="Edit table number, seats or section"
                          className="px-2 py-0.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-[10px] font-bold inline-flex items-center gap-0.5 cursor-pointer"
                        >
                          <Pencil className="w-2.5 h-2.5" /> Edit
                        </button>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            live.status === 'Billing'
                              ? 'bg-purple-200 text-purple-900'
                              : live.status === 'Occupied'
                              ? 'bg-amber-200 text-amber-900'
                              : live.status === 'Reserved'
                              ? 'bg-blue-200 text-blue-900'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {live.status}
                        </span>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      Capacity: {tbl.capacity} Seats • {tbl.floor || 'Main Hall'}
                    </div>

                    {live.openCheck && (
                      <div className="mt-2 p-2 rounded-xl bg-white/80 border border-amber-200 text-[11px] space-y-0.5">
                        <div className="font-bold text-slate-800">
                          {live.openCheck.orders.length} Running KOT(s)
                        </div>
                        <div className="font-extrabold text-amber-800">
                          Outstanding: {formatCurrency(live.openCheck.due)}
                        </div>
                      </div>
                    )}

                    {live.reservation && !live.openCheck && (
                      <div className="mt-2 p-2 rounded-xl bg-white/80 border border-blue-200 text-[11px] space-y-0.5">
                        <div className="font-bold text-blue-900">{live.reservation.guestOrGroupName}</div>
                        <div className="text-blue-700">
                          {live.reservation.eventTime || 'Reserved'} • {live.reservation.pax} Guests
                        </div>
                      </div>
                    )}
                  </div>

                  <div
                    className="flex flex-wrap items-center gap-1.5 mt-3 pt-2.5 border-t border-slate-200/60"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {live.openCheck ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            handleLoadOrderIntoTicket(
                              live.openCheck!.orders[live.openCheck!.orders.length - 1]
                            )
                          }
                          className="flex-1 py-1.5 px-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" /> Edit Order
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCart([]);
                            resetBillingState();
                            setOrderType('Dine In');
                            setTableNumber(tbl.tableNumber);
                            onSubTabChange('terminal');
                          }}
                          className="py-1.5 px-2 rounded-lg bg-slate-900 text-amber-400 text-[11px] font-bold cursor-pointer"
                        >
                          + Items
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSettleTable(tbl.tableNumber);
                            setSettleAmount(live.openCheck!.due);
                          }}
                          className="py-1.5 px-2.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Settle
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            if (editingOrder) {
                              setCart([]);
                              resetBillingState();
                            }
                            setOrderType('Dine In');
                            setTableNumber(tbl.tableNumber);
                            onSubTabChange('terminal');
                          }}
                          className="flex-1 py-1.5 px-2 rounded-lg bg-slate-900 text-amber-400 text-[11px] font-bold cursor-pointer"
                        >
                          Open Table
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveTable(tbl.tableNumber)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Remove table"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </div>
      )}
    </>
  );
};
