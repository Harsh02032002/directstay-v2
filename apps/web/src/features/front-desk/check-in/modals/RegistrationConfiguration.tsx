import React from 'react';
import { Check, Hotel } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function RegistrationConfiguration({ model }: { model: ScreenModel }) {
  const {
    showConfig, setShowConfig, configLogo, setConfigLogo, configName, setConfigName, configAddress,
    setConfigAddress, configGST, setConfigGST, configPhone, setConfigPhone, configEmail, setConfigEmail,
    configWebsite, setConfigWebsite, handleApplyBranding,
  } = model;

  return (
    <>
        {false && showConfig && (
          <div className="bg-slate-50 border border-slate-300 rounded-2xl p-5 shadow-inner space-y-4 animate-fade-in">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <span className="text-xs uppercase font-mono tracking-wider text-[#9E2A2B] font-bold flex items-center gap-1">
                <Hotel className="w-4 h-4" /> Hotel Admin - Configure Form Header Settings
              </span>
              <button onClick={() => setShowConfig(false)} className="text-slate-400 hover:text-slate-600 text-xs">Close</button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <div className="space-y-1 col-span-2">
                <label className="text-[10px] uppercase font-mono text-slate-500 font-bold">Hotel Logo URL</label>
                <input
                  type="text"
                  value={configLogo}
                  onChange={(e) => setConfigLogo(e.target.value)}
                  placeholder="Insert image link or leave empty"
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded focus:ring-1 focus:ring-slate-400 focus:outline-none font-mono"
                />
              </div>
              <div className="space-y-1 col-span-2">
                <label className="text-[10px] uppercase font-mono text-slate-500 font-bold">Hotel Name *</label>
                <input
                  type="text"
                  required
                  value={configName}
                  onChange={(e) => setConfigName(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded"
                />
              </div>
              <div className="space-y-1 col-span-4">
                <label className="text-[10px] uppercase font-mono text-slate-500 font-bold">Hotel Physical Address *</label>
                <input
                  type="text"
                  required
                  value={configAddress}
                  onChange={(e) => setConfigAddress(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] uppercase font-mono text-slate-500 font-bold">GST Number *</label>
                <input
                  type="text"
                  required
                  value={configGST}
                  onChange={(e) => setConfigGST(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded uppercase font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] uppercase font-mono text-slate-500 font-bold">Phone Number *</label>
                <input
                  type="text"
                  required
                  value={configPhone}
                  onChange={(e) => setConfigPhone(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] uppercase font-mono text-slate-500 font-bold">Email Address *</label>
                <input
                  type="text"
                  required
                  value={configEmail}
                  onChange={(e) => setConfigEmail(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] uppercase font-mono text-slate-500 font-bold">Website *</label>
                <input
                  type="text"
                  required
                  value={configWebsite}
                  onChange={(e) => setConfigWebsite(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 text-xs pt-1">
              <button
                type="button"
                onClick={() => setShowConfig(false)}
                className="px-3 py-1.5 bg-slate-200 text-slate-700 hover:bg-slate-300 rounded"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyBranding}
                className="px-4 py-1.5 bg-slate-800 text-white hover:bg-slate-900 font-bold rounded flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" /> Save Brand Details
              </button>
            </div>
          </div>
        )}
    </>
  );
}
