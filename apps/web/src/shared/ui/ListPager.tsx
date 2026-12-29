import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/** Splits a long list into pages. A new list length (search / filter) goes back to page 1 if the page is gone. */
export function usePagedRows<T>(rows: T[], pageSize = 10) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);
  const current = Math.min(page, pages);
  const pageRows = useMemo(() => rows.slice((current - 1) * pageSize, current * pageSize), [rows, current, pageSize]);
  return { page: current, pages, setPage, pageRows, total: rows.length, pageSize };
}

/** "Showing 11–20 of 34" with Prev / page numbers / Next. Hidden when everything fits on one page. */
export const ListPager: React.FC<{
  page: number;
  pages: number;
  total: number;
  pageSize: number;
  setPage: (n: number) => void;
  label?: string;
}> = ({ page, pages, total, pageSize, setPage, label = 'rows' }) => {
  if (pages <= 1) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const nums: (number | '…')[] = [];
  for (let n = 1; n <= pages; n++) {
    if (n === 1 || n === pages || Math.abs(n - page) <= 1) nums.push(n);
    else if (nums[nums.length - 1] !== '…') nums.push('…');
  }
  const btn = 'min-w-8 h-8 px-2 rounded-lg border text-xs font-bold inline-flex items-center justify-center';
  return (
    <div data-testid="list-pager" className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-slate-200 bg-white text-xs text-slate-600">
      <span>
        Showing {from}–{to} of {total} {label}
      </span>
      <div className="flex items-center gap-1">
        <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className={`${btn} border-slate-200 disabled:opacity-40`} aria-label="Previous page">
          <ChevronLeft className="w-4 h-4" />
        </button>
        {nums.map((n, i) =>
          n === '…' ? (
            <span key={`gap-${i}`} className="px-1 text-slate-400">
              …
            </span>
          ) : (
            <button
              key={n}
              type="button"
              onClick={() => setPage(n)}
              aria-current={n === page ? 'page' : undefined}
              className={`${btn} ${n === page ? 'bg-slate-900 border-slate-900 text-white' : 'border-slate-200 hover:bg-slate-50'}`}
            >
              {n}
            </button>
          ),
        )}
        <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} className={`${btn} border-slate-200 disabled:opacity-40`} aria-label="Next page">
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
