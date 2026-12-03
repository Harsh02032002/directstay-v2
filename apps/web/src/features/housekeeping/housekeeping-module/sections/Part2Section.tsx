import React from 'react';
import { Sparkles, CheckCircle2, Search, Building2, AlertCircle, ClipboardCheck } from 'lucide-react';
import { useHousekeepingModule } from '../context';

export const Part2Section: React.FC = () => {
  const {
    viewLayout,
    setViewLayout,
    globalSearch,
    setGlobalSearch,
    setStatusFilter,
    priorityFilter,
    setPriorityFilter,
    totalRoomsCount,
    cleanCount,
    dirtyCount,
    inProgressCount,
    inspectionCount,
    cleanPct,
    dirtyPct,
  } = useHousekeepingModule();
  return (
    <>
{/* 5 Summary KPI Cards (Screenshot Reference Design + All 5 Required Statuses) */}
<div className="ds-mobile-kpi-row grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3.5">
            {/* 1. Total Rooms */}
            <div
              onClick={() => setStatusFilter('ALL')}
              className="bg-white rounded-2xl border border-slate-200 border-l-4 border-l-slate-800 p-4 shadow-2xs cursor-pointer hover:shadow-sm transition flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  Total Rooms
                </span>
                <span className="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 inline-flex items-center justify-center">
                  <Building2 className="w-4 h-4" />
                </span>
              </div>
              <div className="text-3xl font-extrabold text-slate-900 my-2">{totalRoomsCount}</div>
              <div className="flex items-center justify-between gap-1 text-[11px]">
                <span className="text-slate-500 font-medium">Managed Units</span>
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold">
                  {totalRoomsCount} Total
                </span>
              </div>
            </div>

            {/* 2. Clean */}
            <div
              onClick={() => setStatusFilter('Clean')}
              className="bg-white rounded-2xl border border-slate-200 border-l-4 border-l-emerald-500 p-4 shadow-2xs cursor-pointer hover:shadow-sm transition flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  Clean
                </span>
                <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 inline-flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </span>
              </div>
              <div className="text-3xl font-extrabold text-slate-900 my-2">{cleanCount}</div>
              <div className="flex items-center justify-between gap-1 text-[11px]">
                <span className="text-slate-500 font-medium">{cleanPct}% of inventory</span>
                <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-bold">
                  Guest Ready
                </span>
              </div>
            </div>

            {/* 3. Dirty */}
            <div
              onClick={() => setStatusFilter('Dirty')}
              className="bg-white rounded-2xl border border-slate-200 border-l-4 border-l-rose-500 p-4 shadow-2xs cursor-pointer hover:shadow-sm transition flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  Dirty
                </span>
                <span className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 inline-flex items-center justify-center">
                  <AlertCircle className="w-4 h-4" />
                </span>
              </div>
              <div className="text-3xl font-extrabold text-slate-900 my-2">{dirtyCount}</div>
              <div className="flex items-center justify-between gap-1 text-[11px]">
                <span className="text-slate-500 font-medium">{dirtyPct}% need turnover</span>
                <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 font-bold">
                  Requires Cleaning
                </span>
              </div>
            </div>

            {/* 4. Cleaning in Progress */}
            <div
              onClick={() => setStatusFilter('In Progress')}
              className="bg-white rounded-2xl border border-slate-200 border-l-4 border-l-amber-500 p-4 shadow-2xs cursor-pointer hover:shadow-sm transition flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  Cleaning in Progress
                </span>
                <span className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 inline-flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </span>
              </div>
              <div className="text-3xl font-extrabold text-slate-900 my-2">{inProgressCount}</div>
              <div className="flex items-center justify-between gap-1 text-[11px]">
                <span className="text-slate-500 font-medium">Active turnaround</span>
                <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 font-bold">
                  In Progress
                </span>
              </div>
            </div>

            {/* 5. Inspection Pending */}
            <div
              onClick={() => setStatusFilter('Inspection')}
              className="col-span-2 sm:col-span-1 bg-white rounded-2xl border border-slate-200 border-l-4 border-l-indigo-500 p-4 shadow-2xs cursor-pointer hover:shadow-sm transition flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  Inspection Pending
                </span>
                <span className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 inline-flex items-center justify-center">
                  <ClipboardCheck className="w-4 h-4" />
                </span>
              </div>
              <div className="text-3xl font-extrabold text-slate-900 my-2">{inspectionCount}</div>
              <div className="flex items-center justify-between gap-1 text-[11px]">
                <span className="text-slate-500 font-medium">Supervisor check</span>
                <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-bold">
                  Pending Verify
                </span>
              </div>
            </div>
          </div>
{/* View Mode Bar: Board View | Table View | By Attendant + Search & Priority Filter */}
<div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="inline-flex items-center bg-white p-1 rounded-xl border border-slate-200 shadow-2xs w-fit">
              <button
                type="button"
                onClick={() => setViewLayout('board')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  viewLayout === 'board'
                    ? 'bg-slate-900 text-amber-400 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Board View
              </button>
              <button
                type="button"
                onClick={() => setViewLayout('table')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  viewLayout === 'table'
                    ? 'bg-slate-900 text-amber-400 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Table View
              </button>
              <button
                type="button"
                onClick={() => setViewLayout('attendant')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  viewLayout === 'attendant'
                    ? 'bg-slate-900 text-amber-400 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                By Attendant
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:flex-none">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Search room, attendant, category..."
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:border-amber-500 w-full sm:w-60"
                />
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <span className="font-bold text-slate-600">Priority:</span>
                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value as any)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white font-bold text-slate-800 text-xs focus:outline-none focus:border-amber-500"
                >
                  <option value="ALL">All</option>
                  <option value="Urgent">Urgent</option>
                  <option value="High">High</option>
                  <option value="Normal">Normal</option>
                  <option value="Low">Low</option>
                </select>
              </div>
            </div>
          </div>
{/* Main Workspace Container with Floor Filter Pills + Room Search + Status Dropdown */}
    </>
  );
};
