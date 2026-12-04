import React from 'react';
import { Search } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function BookingsFilters({ model }: { model: ScreenModel }) {
  const {
    searchQuery, setSearchQuery, statusFilter, setStatusFilter, categoryFilter, setCategoryFilter,
    masterBookingsList,
  } = model;

  return (
    <>
      <div className="bg-white p-4 border border-luxury-brown-200/50 rounded-2xl space-y-3.5 shadow-2xs no-print">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Quick Search */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-luxury-brown-400" />
            <input
              type="text"
              placeholder="Search by ID, guest name, mobile, or room unit..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border border-luxury-brown-200 rounded-xl text-xs bg-luxury-beige-50/10 focus:outline-none focus:ring-1 focus:ring-luxury-gold-500 text-luxury-brown-950"
            />
          </div>

          {/* Quick Filters */}
          <div className="flex flex-wrap gap-2">
            {/* Status Selector Dropdown */}
            <div className="flex items-center gap-1 bg-luxury-beige-50 px-2.5 py-1 rounded-xl border border-luxury-brown-200">
              <span className="text-[10px] font-mono text-luxury-brown-500 font-bold uppercase">Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-transparent text-xs font-serif font-bold text-luxury-brown-900 border-none focus:outline-none p-0 pr-6 cursor-pointer"
              >
                <option value="All">All Statuses</option>
                <option value="Advance Booking">Advance Booking</option>
                <option value="Checked In">Checked In</option>
                <option value="Checked Out">Checked Out</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>

            {/* Room Category Dropdown */}
            <div className="flex items-center gap-1 bg-luxury-beige-50 px-2.5 py-1 rounded-xl border border-luxury-brown-200">
              <span className="text-[10px] font-mono text-luxury-brown-500 font-bold uppercase">Category:</span>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="bg-transparent text-xs font-serif font-bold text-luxury-brown-900 border-none focus:outline-none p-0 pr-6 cursor-pointer"
              >
                <option value="All">All Categories</option>
                {Array.from(new Set(masterBookingsList.map(b => b.roomType))).map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <button
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('All');
                setCategoryFilter('All');
              }}
              title="Reset Search Parameters"
              className="px-3 py-1.5 bg-luxury-brown-50 hover:bg-luxury-brown-100 text-luxury-brown-850 rounded-xl text-xs font-medium transition-colors"
            >
              Clear
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
