import React, { useState } from 'react';
import BulkImportPanel from './BulkImportPanel';
import { Download, FileSpreadsheet, ShieldCheck } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';
import { buildHotelExportSheets } from '@directstay/shared/lib/hotelDataExport';
import { buildXlsx } from '@directstay/shared/lib/xlsxWriter';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { authHeaders } from './propertyAccount';

interface Props {
  hotelId: string;
  hotelName?: string;
}

/** Owner/Admin: download every record of this hotel as one Excel file, with the activity log (who, what, when). */
export const DataBackupView: React.FC<Props> = ({ hotelId, hotelName }) => {
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState<{ name: string; count: number }[] | null>(null);

  const download = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/db/state?hotelId=${encodeURIComponent(hotelId)}`, { headers: authHeaders() });
      const body = await res.json().catch(() => null);
      const state = body?.data || body?.state;
      if (!res.ok || !state || typeof state !== 'object') throw new Error(body?.error?.message || body?.error || 'Could not load hotel data');
      const sheets = buildHotelExportSheets(state, hotelId);
      const bytes = buildXlsx(sheets);
      const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `DirectStay-Backup-${(hotelName || hotelId).replace(/[^a-z0-9]+/gi, '-')}-${getTodayIst()}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setSummary(sheets.map((s) => ({ name: s.name, count: Math.max(0, s.rows.length - 1) })));
      showToast('Excel backup downloaded', 'success');
    } catch (e: any) {
      showToast(e?.message || 'Could not create the backup', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
    <div className="bg-white border border-luxury-brown-100 rounded-3xl p-6 shadow-sm space-y-5">
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
          <FileSpreadsheet className="w-5 h-5 text-emerald-700" />
        </div>
        <div>
          <h3 className="font-serif font-bold text-lg text-luxury-brown-950">Full Data Backup (Excel)</h3>
          <p className="text-xs text-luxury-brown-600 mt-1">
            Download all data of {hotelName || 'this hotel'} in one Excel file: reservations, check-ins, invoices, payments,
            POS orders, rooms, guests, staff, expenses, inventory and more, one sheet each.
          </p>
        </div>
      </div>
      <ul className="text-xs text-luxury-brown-700 space-y-1.5 list-disc pl-5">
        <li>The first sheet, <b>Activity Log</b>, shows who added or changed what, with date and exact time (IST).</li>
        <li>Every sheet keeps the record&apos;s created and last-updated time and who updated it.</li>
        <li>Passwords and login secrets are never included. ID photos are marked as &quot;[file attached]&quot;.</li>
      </ul>
      <button
        type="button"
        onClick={download}
        disabled={busy}
        className="px-5 py-2.5 rounded-xl bg-luxury-brown-900 text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
      >
        <Download className="w-4 h-4" /> {busy ? 'Preparing Excel…' : 'Download Full Backup (.xlsx)'}
      </button>
      {summary && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs">
          <p className="font-bold text-emerald-800 flex items-center gap-1.5 mb-2"><ShieldCheck className="w-4 h-4" /> Backup ready: {summary.length} sheets</p>
          <div className="flex flex-wrap gap-1.5">
            {summary.map((s) => (
              <span key={s.name} className="px-2 py-0.5 rounded-lg bg-white border border-emerald-200 text-emerald-900">{s.name}: {s.count}</span>
            ))}
          </div>
        </div>
      )}
    </div>
    <BulkImportPanel hotelId={hotelId} />
    </div>
  );
};

export default DataBackupView;
