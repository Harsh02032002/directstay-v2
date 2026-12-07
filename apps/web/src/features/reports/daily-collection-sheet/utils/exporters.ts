export interface DailyCollectionExportParams {
  reportRows: any[];
  totals: any;
  hotelName: string;
  formattedDisplayDate: string;
  selectedDate: string;
  openingBalance: number;
  closingCounterSubtotal: number;
  totalExpenseAmt: number;
  ownerHandover: number;
  finalClosingBalance: number;
  activeExpenseNote: string;
}

export function downloadDailyCollectionExcel(params: DailyCollectionExportParams): void {
  const {
    reportRows, totals, hotelName, formattedDisplayDate, selectedDate,
    openingBalance, closingCounterSubtotal, totalExpenseAmt, ownerHandover, finalClosingBalance,
  } = params;
    const esc = (v: any) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const dataRowsHtml = reportRows
      .map(
        (r) => `
      <tr>
        <td style="text-align:center;">${r.no}</td>
        <td style="text-align:left;font-weight:bold;">${esc(r.guestName)}</td>
        <td style="text-align:center;">${esc(r.roomNumber)}</td>
        <td style="text-align:center;background:#ffff00;font-weight:bold;">${r.nights}</td>
        <td style="text-align:center;">${esc(daysLeftText(r))}</td>
        <td style="text-align:right;">${r.openingBalance || ''}</td>
        <td style="text-align:right;">${r.roomTariff}</td>
        <td style="text-align:right;">${r.gst}</td>
        <td style="text-align:right;">${r.totalRoom}</td>
        <td style="text-align:right;">${r.food}</td>
        <td style="text-align:right;">${r.waterBottle}</td>
        <td style="text-align:right;">${r.laundry}</td>
        <td style="text-align:right;">${r.anyOthers}</td>
        <td style="text-align:right;">${r.totalExtra}</td>
        <td style="text-align:right;font-weight:bold;">${r.grandTotal}</td>
        <td style="text-align:right;">${r.cash}</td>
        <td style="text-align:right;">${r.upi}</td>
        <td style="text-align:right;">${r.icici}</td>
        <td style="text-align:right;">${r.totalPayment}</td>
        <td style="text-align:right;font-weight:bold;">${r.balanceDue}</td>
      </tr>`
      )
      .join('');

    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="utf-8" /></head>
      <body>
        <table border="1" cellspacing="0" cellpadding="4" style="border-collapse:collapse;font-family:Calibri,Arial,sans-serif;font-size:11pt;">
          <tr>
            <td colspan="20" style="text-align:center;font-weight:bold;font-size:14pt;background:#f3f4f6;">${esc(hotelName.toUpperCase())} - DAILY COLLECTION SHEET</td>
          </tr>
          <tr>
            <td colspan="20" style="text-align:center;font-weight:bold;font-style:italic;font-size:12pt;">${esc(formattedDisplayDate)}</td>
          </tr>
          <tr style="background:#d9d9d9;font-weight:bold;text-align:center;color:#c00000;">
            <td rowspan="2">SR. NO.</td>
            <td rowspan="2">CUSTOMER NAME</td>
            <td rowspan="2">ROOM NO.</td>
            <td rowspan="2">NO OF DAYS</td>
            <td rowspan="2">DAYS LEFT</td>
            <td rowspan="2" style="color:#002060;">OPENING BALANCE</td>
            <td rowspan="2">ROOM TARIFF</td>
            <td rowspan="2">GST</td>
            <td rowspan="2">TOTAL<br/>ROOM TARIFF (+) GST</td>
            <td colspan="4">EXTRA SERVICE</td>
            <td rowspan="2">TOTAL EXTRA SERVICE</td>
            <td rowspan="2">TOTAL (ROOM TARIFF AND EXTRA SERVICE)</td>
            <td colspan="3">PAYMENT</td>
            <td rowspan="2">TOTAL PAYMENT</td>
            <td rowspan="2" style="color:#002060;">BALANCE DUE</td>
          </tr>
          <tr style="background:#d9d9d9;font-weight:bold;text-align:center;color:#c00000;">
            <td>FOOD</td>
            <td>WATER BOTTLE</td>
            <td>LAUNDRY CHARGES</td>
            <td>ANY OTHERS</td>
            <td>CASH</td>
            <td>UPI</td>
            <td>ICICI</td>
          </tr>
          <tr style="background:#d9d9d9;font-weight:bold;text-align:center;color:#c00000;">
            <td>1</td><td>2</td><td>3</td><td>4</td><td>5</td><td>6</td><td>7</td><td>8</td><td>9</td>
            <td>10</td><td>11</td><td>12</td><td>13</td><td>14</td><td>15</td>
            <td>16</td><td>17</td><td>18</td><td>19</td><td>20</td>
          </tr>
          <tr style="background:#e7e6e6;font-weight:bold;text-align:center;color:#c00000;">
            <td></td><td></td><td></td><td></td><td></td><td>***</td><td></td><td></td><td>(6+7+8)</td>
            <td></td><td></td><td></td><td></td><td>(10+11+12+13)</td><td>(9+14)</td>
            <td></td><td></td><td></td><td>(16+17+18)</td><td>(15-19)</td>
          </tr>
          ${dataRowsHtml}
          <tr style="background:#d9d9d9;font-weight:bold;color:#c00000;">
            <td></td><td></td><td style="text-align:center;">TOTAL</td><td></td><td></td>
            <td style="text-align:right;">${totals.openingBalance || ''}</td>
            <td style="text-align:right;">${totals.roomTariff}</td>
            <td style="text-align:right;">${totals.gst}</td>
            <td style="text-align:right;">${totals.totalRoom}</td>
            <td style="text-align:right;">${totals.food}</td>
            <td style="text-align:right;">${totals.waterBottle}</td>
            <td style="text-align:right;">${totals.laundry}</td>
            <td style="text-align:right;">${totals.anyOthers}</td>
            <td style="text-align:right;">${totals.totalExtra}</td>
            <td style="text-align:right;">${totals.grandTotal}</td>
            <td style="text-align:right;">${totals.cash}</td>
            <td style="text-align:right;">${totals.upi}</td>
            <td style="text-align:right;">${totals.icici}</td>
            <td style="text-align:right;">${totals.totalPayment}</td>
            <td style="text-align:right;">${totals.balanceDue}</td>
          </tr>
          <tr><td colspan="20" style="border:none;">&nbsp;</td></tr>
          <tr>
            <td colspan="2" style="font-weight:bold;color:#c00000;background:#d9d9d9;">OPENING CASH BALANCE</td>
            <td style="text-align:right;font-weight:bold;color:#c00000;background:#d9d9d9;">${openingBalance}</td>
            <td colspan="2" style="border:none;"></td>
            <td colspan="6" style="border:none;font-weight:bold;font-style:italic;color:#c00000;">&#8594; TO BE CARRIED FORWARD FROM LAST DATE</td>
          </tr>
          <tr>
            <td colspan="2" style="font-weight:bold;">CASH COLLECTION TODAY</td>
            <td style="text-align:right;font-weight:bold;">${totals.cash}</td>
            <td style="border:none;"></td>
            <td style="border:none;text-align:center;font-weight:bold;">***</td>
            <td colspan="6" style="border:none;font-weight:bold;">TO BE CARRIED FORWARD FROM LAST DATE</td>
          </tr>
          <tr style="background:#d9d9d9;font-weight:bold;">
            <td colspan="2">TOTAL</td>
            <td style="text-align:right;">${closingCounterSubtotal}</td>
          </tr>
          <tr>
            <td colspan="2" style="font-weight:bold;">LESS : EXPENSES</td>
            <td style="text-align:right;font-weight:bold;">${totalExpenseAmt}</td>
          </tr>
          <tr>
            <td colspan="2" style="font-weight:bold;">LESS : TAKEN BY OWNER</td>
            <td style="text-align:right;font-weight:bold;">${ownerHandover}</td>
          </tr>
          <tr style="background:#d9d9d9;font-weight:bold;color:#c00000;">
            <td colspan="2">CLOSING CASH BALANCE</td>
            <td style="text-align:right;">${finalClosingBalance}</td>
          </tr>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Daily_Collection_Sheet_${selectedDate}.xls`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

/** Column 5 "DAYS LEFT" as text for the exports (same wording as the on-screen badge). */
function daysLeftText(r: any): string {
  if (r.stayStatus === 'checked_out') return 'CHECKED OUT';
  if (r.stayStatus === 'checkout_today') return 'CHECKOUT TODAY';
  if (r.stayStatus === 'overdue') return 'OVERDUE';
  if (typeof r.daysLeft !== 'number') return '';
  return `${r.daysLeft} ${r.daysLeft === 1 ? 'DAY' : 'DAYS'}`;
}

export function downloadDailyCollectionCsv(params: DailyCollectionExportParams): void {
  const {
    reportRows, totals, formattedDisplayDate, selectedDate,
    openingBalance, closingCounterSubtotal, totalExpenseAmt, ownerHandover, finalClosingBalance, activeExpenseNote,
  } = params;
    const headers = [
      'SR. NO.', 'CUSTOMER NAME', 'ROOM NO.', 'NO OF DAYS', 'DAYS LEFT', 'OPENING BALANCE',
      'ROOM TARIFF', 'GST', 'TOTAL ROOM TARIFF (+) GST',
      'FOOD', 'WATER BOTTLE', 'LAUNDRY CHARGES', 'ANY OTHERS', 'TOTAL EXTRA SERVICE',
      'TOTAL (ROOM TARIFF AND EXTRA SERVICE)',
      'CASH', 'UPI', 'ICICI', 'TOTAL PAYMENT', 'BALANCE DUE'
    ];

    const colNumbers = [
      '1', '2', '3', '4', '5', '6',
      '7', '8', '9',
      '10', '11', '12', '13', '14',
      '15',
      '16', '17', '18', '19', '20'
    ];

    const formulaReference = [
      '', '', '', '', '', '***',
      '', '', '(6+7+8)',
      '', '', '', '', '(10+11+12+13)',
      '(9+14)',
      '', '', '', '(16+17+18)', '(15-19)'
    ];

    const rows = reportRows.map((r) => [
      r.no,
      `"${String(r.guestName || '').replace(/"/g, '""')}"`,
      `"${String(r.roomNumber || '')}"`,
      r.nights,
      `"${daysLeftText(r)}"`,
      r.openingBalance,
      r.roomTariff,
      r.gst,
      r.totalRoom,
      r.food,
      r.waterBottle,
      r.laundry,
      r.anyOthers,
      r.totalExtra,
      r.grandTotal,
      r.cash,
      r.upi,
      r.icici,
      r.totalPayment,
      r.balanceDue
    ]);

    const totalRow = [
      '', '', 'TOTAL', '', '', totals.openingBalance,
      totals.roomTariff, totals.gst, totals.totalRoom,
      totals.food, totals.waterBottle, totals.laundry, totals.anyOthers, totals.totalExtra,
      totals.grandTotal,
      totals.cash, totals.upi, totals.icici, totals.totalPayment, totals.balanceDue
    ];

    const csvContent = [
      `"DRAFT FORMAT DAILY COLLECTION"`,
      `"${formattedDisplayDate}"`,
      headers.join(','),
      colNumbers.join(','),
      formulaReference.join(','),
      ...rows.map((row) => row.join(',')),
      totalRow.join(','),
      '',
      `"OPENING CASH BALANCE",${openingBalance},,"TO BE CARRIED FORWARD FROM LAST DATE"`,
      `"CASH COLLECTION TODAY",${totals.cash},"***","TO BE CARRIED FORWARD FROM LAST DATE"`,
      `"TOTAL",${closingCounterSubtotal}`,
      `"LESS : EXPENSES",${totalExpenseAmt}`,
      `"LESS : TAKEN BY OWNER",${ownerHandover}`,
      `"CLOSING CASH BALANCE",${finalClosingBalance}`,
      activeExpenseNote ? `"NOTE - ${activeExpenseNote}"` : ''
    ].filter(Boolean).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Daily_Collection_Sheet_${selectedDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
