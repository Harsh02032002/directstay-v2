import { r2 } from '@directstay/shared/billing/billCalculator';
import { openPrintWindow } from '@directstay/shared/print/printDocument';

export function createDaybookExportHandlers(ctx: any) {
  const { todayStr, totalHotelCollections, totalPendingBalanceDue, allDatesPendingBalanceDue, isDateRangeFiltered, totalOperatingExpenses, totalBillingGross, netReceivedMinusExpenses, filteredDaybookEntries } = ctx;
  const handleExportDaybookCsv = () => {
    const headers = ['Date', 'Particulars', 'Category / Details', 'Bill / Ref No.', 'Payment Mode', 'Money In (+)', 'Money Out (-)'];
    const escCsv = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csvRows = [
      headers.join(','),
      ...filteredDaybookEntries.map((r) =>
        [
          escCsv(r.date),
          escCsv(r.particulars),
          escCsv(r.subDetail),
          escCsv(r.refNo),
          escCsv(r.paymentMode),
          r.moneyIn.toFixed(2),
          r.moneyOut.toFixed(2),
        ].join(',')
      ),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Hotel-Daybook-${todayStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintDaybook = () => {
    const totIn = r2(filteredDaybookEntries.reduce((s, r) => s + r.moneyIn, 0));
    const totOut = r2(filteredDaybookEntries.reduce((s, r) => s + r.moneyOut, 0));
    const rowsHtml = filteredDaybookEntries
      .map(
        (r) => `<tr>
          <td style="padding:5px 6px;border-bottom:1px solid #ddd">${r.date}</td>
          <td style="padding:5px 6px;border-bottom:1px solid #ddd"><strong>${r.particulars}</strong><div style="font-size:10px;color:#555">${r.subDetail}</div></td>
          <td style="padding:5px 6px;border-bottom:1px solid #ddd">${r.refNo}</td>
          <td style="padding:5px 6px;border-bottom:1px solid #ddd">${r.paymentMode}</td>
          <td style="padding:5px 6px;border-bottom:1px solid #ddd;text-align:right;color:#047857;font-weight:700">${r.moneyIn > 0 ? `Rs ${r.moneyIn.toFixed(2)}` : '-'}</td>
          <td style="padding:5px 6px;border-bottom:1px solid #ddd;text-align:right;color:#be123c;font-weight:700">${r.moneyOut > 0 ? `Rs ${r.moneyOut.toFixed(2)}` : '-'}</td>
        </tr>`
      )
      .join('');
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Hotel Daybook</title>
      <style>body{font-family:Arial,sans-serif;padding:16px;font-size:12px;color:#111}table{width:100%;border-collapse:collapse;margin-top:12px}th{background:#111;color:#fff;padding:6px;text-align:left}</style>
      </head><body>
      <h2 style="margin:0">Hotel Hisaab — Date-Wise Daybook Ledger</h2>
      <p style="margin:4px 0 10px;color:#555">Total Billing: Rs ${totalBillingGross.toFixed(2)} | Total Received: Rs ${totalHotelCollections.toFixed(2)} | Open Pending Dues: Rs ${allDatesPendingBalanceDue.toFixed(2)}${isDateRangeFiltered ? ` (Range bills due: Rs ${totalPendingBalanceDue.toFixed(2)})` : ''} | Expenses: Rs ${totalOperatingExpenses.toFixed(2)} | Net Balance: Rs ${netReceivedMinusExpenses.toFixed(2)}</p>
      <table><thead><tr><th>Date</th><th>Particulars</th><th>Bill / Ref No.</th><th>Mode</th><th style="text-align:right">Money In (+)</th><th style="text-align:right">Money Out (-)</th></tr></thead>
      <tbody>${rowsHtml}
      <tr style="font-weight:700;background:#f8fafc"><td colspan="4" style="padding:6px">TOTAL</td><td style="padding:6px;text-align:right;color:#047857">Rs ${totIn.toFixed(2)}</td><td style="padding:6px;text-align:right;color:#be123c">Rs ${totOut.toFixed(2)}</td></tr>
      </tbody></table></body></html>`;
    openPrintWindow(html, true);
  };
  return { handleExportDaybookCsv, handlePrintDaybook };
}
