import React from 'react';
import { X } from 'lucide-react';
import { useOtaManagerModule } from '../context';

export const Part5Section: React.FC = () => {
  const {
    assetGroups,
    activeChannels,
    isRateModalOpen,
    setIsRateModalOpen,
    rateChannelId,
    setRateChannelId,
    ratePmsCat,
    setRatePmsCat,
    rateBasePrice,
    setRateBasePrice,
    rateWeekdayPrice,
    setRateWeekdayPrice,
    rateWeekendPrice,
    setRateWeekendPrice,
    rateExtraAdult,
    setRateExtraAdult,
    rateExtraChild,
    setRateExtraChild,
    rateMinStay,
    setRateMinStay,
    rateMaxStay,
    setRateMaxStay,
    rateStopSell,
    setRateStopSell,
    isBulkRateModalOpen,
    setIsBulkRateModalOpen,
    bulkChannels,
    setBulkChannels,
    bulkPmsCat,
    setBulkPmsCat,
    bulkStartDate,
    setBulkStartDate,
    bulkEndDate,
    setBulkEndDate,
    bulkMarkup,
    setBulkMarkup,
    bulkMinStay,
    setBulkMinStay,
    isSettlementModalOpen,
    setIsSettlementModalOpen,
    settleChannelId,
    setSettleChannelId,
    settleRef,
    setSettleRef,
    settleGross,
    setSettleGross,
    settleCommission,
    setSettleCommission,
    settleTds,
    setSettleTds,
    settleNet,
    setSettleNet,
    settleDate,
    setSettleDate,
    settleNotes,
    setSettleNotes,
    handleSaveRateRule,
    handleSaveBulkRates,
    handleSaveSettlement,
  } = useOtaManagerModule();
  return (
    <>
{isRateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden animate-fade-in">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="text-sm font-black text-amber-400">Configure Custom OTA Rate Plan</h3>
              <button
                type="button"
                onClick={() => setIsRateModalOpen(false)}
                className="p-1 rounded hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRateRule} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Channel</label>
                  <select
                    value={rateChannelId}
                    onChange={(e) => setRateChannelId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                  >
                    <option value="all">All Channels</option>
                    {activeChannels.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">PMS Room Category *</label>
                  <select
                    value={ratePmsCat}
                    onChange={(e) => setRatePmsCat(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                  >
                    {assetGroups.map((g) => (
                      <option key={g.id} value={g.name}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">OTA Base Price (₹)</label>
                  <input
                    type="number"
                    value={rateBasePrice}
                    onChange={(e) => setRateBasePrice(Number(e.target.value))}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Weekday Price (₹)</label>
                  <input
                    type="number"
                    value={rateWeekdayPrice}
                    onChange={(e) => setRateWeekdayPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Weekend Price (₹)</label>
                  <input
                    type="number"
                    value={rateWeekendPrice}
                    onChange={(e) => setRateWeekendPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Extra Adult (₹)</label>
                  <input
                    type="number"
                    value={rateExtraAdult}
                    onChange={(e) => setRateExtraAdult(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Extra Child (₹)</label>
                  <input
                    type="number"
                    value={rateExtraChild}
                    onChange={(e) => setRateExtraChild(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Min Stay (Nights)</label>
                  <input
                    type="number"
                    value={rateMinStay}
                    onChange={(e) => setRateMinStay(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Max Stay (Nights)</label>
                  <input
                    type="number"
                    value={rateMaxStay}
                    onChange={(e) => setRateMaxStay(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
                <div className="flex flex-col justify-end">
                  <label className="flex items-center gap-2 cursor-pointer pb-2">
                    <input
                      type="checkbox"
                      checked={rateStopSell}
                      onChange={(e) => setRateStopSell(e.target.checked)}
                      className="w-4 h-4 rounded text-amber-600"
                    />
                    <span className="font-bold text-rose-700">Stop Sell</span>
                  </label>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs cursor-pointer shadow-sm"
                >
                  Save Rate Rule & Push to Channel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
{/* ================================================================ */}
{/* MODAL 4: BULK SEASONAL RATE UPDATE                               */}
{/* ================================================================ */}
{isBulkRateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden animate-fade-in">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="text-sm font-black text-amber-400">Bulk Seasonal Price Update</h3>
              <button
                type="button"
                onClick={() => setIsBulkRateModalOpen(false)}
                className="p-1 rounded hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBulkRates} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">PMS Room Category *</label>
                <select
                  value={bulkPmsCat}
                  onChange={(e) => setBulkPmsCat(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                >
                  {assetGroups.map((g) => (
                    <option key={g.id} value={g.name}>
                      {g.name} (Base ₹{g.basePrice})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={bulkStartDate}
                    onChange={(e) => setBulkStartDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">End Date</label>
                  <input
                    type="date"
                    value={bulkEndDate}
                    onChange={(e) => setBulkEndDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Seasonal Markup %</label>
                  <input
                    type="number"
                    value={bulkMarkup}
                    onChange={(e) => setBulkMarkup(Number(e.target.value))}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Min Stay (Nights)</label>
                  <input
                    type="number"
                    value={bulkMinStay}
                    onChange={(e) => setBulkMinStay(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Target Channels</label>
                <div className="grid grid-cols-2 gap-2">
                  {activeChannels.map((c) => (
                    <label key={c.id} className="flex items-center gap-1.5 p-2 rounded-lg border border-slate-200">
                      <input
                        type="checkbox"
                        checked={bulkChannels.includes(c.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setBulkChannels([...bulkChannels, c.id]);
                          } else {
                            setBulkChannels(bulkChannels.filter((id) => id !== c.id));
                          }
                        }}
                        className="rounded text-amber-600"
                      />
                      <span className="font-bold">{c.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs cursor-pointer shadow-sm"
                >
                  Apply Bulk Update to Selected OTAs
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
{/* ================================================================ */}
{/* MODAL 5: RECORD SETTLEMENT PAYOUT                                */}
{/* ================================================================ */}
{isSettlementModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden animate-fade-in">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="text-sm font-black text-amber-400">Record OTA Payout Settlement</h3>
              <button
                type="button"
                onClick={() => setIsSettlementModalOpen(false)}
                className="p-1 rounded hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSettlement} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Channel *</label>
                  <select
                    value={settleChannelId}
                    onChange={(e) => setSettleChannelId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                  >
                    {activeChannels.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Settlement UTR / Ref *</label>
                  <input
                    type="text"
                    value={settleRef}
                    onChange={(e) => setSettleRef(e.target.value)}
                    required
                    placeholder="e.g. UTR-MMT-908129"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Gross GMV (₹)</label>
                  <input
                    type="number"
                    value={settleGross}
                    onChange={(e) => setSettleGross(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Commission Deducted (₹)</label>
                  <input
                    type="number"
                    value={settleCommission}
                    onChange={(e) => {
                      const comm = Number(e.target.value);
                      setSettleCommission(comm);
                      setSettleNet(Math.max(0, settleGross - comm - settleTds));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">TDS / TCS Deducted (₹)</label>
                  <input
                    type="number"
                    value={settleTds}
                    onChange={(e) => {
                      const tds = Number(e.target.value);
                      setSettleTds(tds);
                      setSettleNet(Math.max(0, settleGross - settleCommission - tds));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Net Settled Amount (₹) *</label>
                  <input
                    type="number"
                    value={settleNet}
                    onChange={(e) => setSettleNet(Number(e.target.value))}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-emerald-50 font-black text-emerald-900"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Payout Date</label>
                <input
                  type="date"
                  value={settleDate}
                  onChange={(e) => setSettleDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Notes</label>
                <input
                  type="text"
                  value={settleNotes}
                  onChange={(e) => setSettleNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs cursor-pointer shadow-sm"
                >
                  Save Settlement & Update Ledger
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
{/* ================================================================ */}
{/* DRAWER: VIEW OTA BOOKING DETAILS                                 */}
{/* ================================================================ */}
    </>
  );
};
