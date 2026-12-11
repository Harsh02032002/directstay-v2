import React from 'react';
import { Plus, X } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function AddService({ model }: { model: ScreenModel }) {
  const {
    showAddServiceModal, setShowAddServiceModal, handleSaveNewService, newServiceName, setNewServiceName,
    newServiceAmount, setNewServiceAmount, isSavingService,
  } = model;

  return (
    <>
      {showAddServiceModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-luxury-brown-200 rounded-2xl p-6 max-w-md w-full space-y-4 text-[#263449] shadow-2xl">
            <div className="flex justify-between items-center border-b border-luxury-brown-200 pb-3">
              <h3 className="text-base font-serif font-bold text-[#263449] flex items-center gap-2">
                <Plus className="w-5 h-5 text-[color:var(--ds-accent,#C49A3A)]" /> Add Service
              </h3>
              <button
                type="button"
                onClick={() => setShowAddServiceModal(false)}
                className="text-slate-400 hover:text-[#263449] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNewService} className="space-y-3.5 text-xs">
              <div>
                <label className="text-[#263449] font-bold block mb-1">Service Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Airport Pickup, Ironing, Spa, Room Heater"
                  value={newServiceName}
                  onChange={e => setNewServiceName(e.target.value)}
                  className="w-full bg-white border border-luxury-brown-200 rounded-lg p-2.5 text-[#263449]"
                />
              </div>

              <div>
                <label className="text-[#263449] font-bold block mb-1">Amount (₹) *</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  required
                  placeholder="e.g., 500"
                  value={newServiceAmount}
                  onChange={e => setNewServiceAmount(e.target.value)}
                  className="w-full bg-white border border-luxury-brown-200 rounded-lg p-2.5 text-[#263449] font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-luxury-brown-200">
                <button
                  type="button"
                  onClick={() => setShowAddServiceModal(false)}
                  className="px-4 py-2 bg-[#F4F6F9] hover:bg-slate-200 text-[#263449] border border-luxury-brown-200 font-semibold rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingService}
                  className="px-5 py-2 bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#a9822d] disabled:opacity-50 text-white font-bold rounded-lg shadow cursor-pointer"
                >
                  {isSavingService ? 'Saving...' : 'Save Service'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
