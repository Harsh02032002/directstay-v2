import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function ReservationPagination({ model }: { model: ScreenModel }) {
  const {
    totalItems, startIdx, rowsPerPage, setRowsPerPage, safePage, setCurrentPage, totalPages,
  } = model;

  return (
    <>
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 text-xs text-slate-600 no-print">
        <div className="flex items-center gap-4 flex-wrap">
          <span className="font-semibold text-slate-700">
            Showing {totalItems === 0 ? 0 : startIdx + 1}–{Math.min(startIdx + rowsPerPage, totalItems)} of {totalItems}{' '}
            {totalItems === 1 ? 'reservation' : 'reservations'}
          </span>
          <div className="flex items-center gap-2">
            <span className="text-slate-500">Rows per page:</span>
            <select
              value={rowsPerPage}
              onChange={e => setRowsPerPage(Number(e.target.value))}
              className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg font-bold text-slate-800 cursor-pointer"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            className="w-8 h-8 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-600 disabled:opacity-40 hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          {Array.from({ length: totalPages }, (_, idx) => idx + 1)
            .filter(p => p === 1 || p === totalPages || Math.abs(p - safePage) <= 1)
            .reduce<Array<number | 'ellipsis'>>((acc, p, i, arr) => {
              if (i > 0 && p - (arr[i - 1] as number) > 1) acc.push('ellipsis');
              acc.push(p);
              return acc;
            }, [])
            .map((entry, idx) =>
              entry === 'ellipsis' ? (
                <span key={`el-${idx}`} className="px-1 text-slate-400">
                  …
                </span>
              ) : (
                <button
                  key={entry}
                  type="button"
                  onClick={() => setCurrentPage(entry)}
                  className={`w-8 h-8 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                    safePage === entry
                      ? 'bg-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-primary,#17120F)] shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {entry}
                </button>
              )
            )}
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            className="w-8 h-8 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-600 disabled:opacity-40 hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </>
  );
}
