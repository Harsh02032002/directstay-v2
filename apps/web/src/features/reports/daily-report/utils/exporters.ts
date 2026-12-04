export function exportDailyReportCsv(params: { activeRange: { start: string; end: string }; filterDateType: string; sortedRecords: any[]; aggregates: any }) {
  const { activeRange, filterDateType, sortedRecords, aggregates } = params;
    let csv = '\uFEFF'; // UTF-8 BOM
    csv += 'DIRECTSTAY DAILY REPORT STATEMENT\n';
    csv += `Audit Date Range,${activeRange.start} to ${activeRange.end} (Filter: ${filterDateType.toUpperCase()})\n`;
    csv += `Generated Time,${new Date().toLocaleString()}\n\n`;

    const headers = [
      'Booking ID', 'Guest Name', 'Owner Name', 'Room Number', 'Booking Amount (INR)', 
      'Extra Charges', 'Food Charges', 'Water Bottle Charges', 'Total Bill', 
      'Payment Method', 'Booking Type', 'OTA Name', 'Paid Amount', 'Pending Amount', 
      'Check-in Date', 'Check-out Date'
    ];
    csv += headers.join(',') + '\n';

    sortedRecords.forEach(r => {
      const row = [
        `"${r.id}"`,
        `"${r.guestName.replace(/"/g, '""')}"`,
        `"${r.ownerName.replace(/"/g, '""')}"`,
        `"${r.roomNumber}"`,
        r.bookingAmount,
        r.extraCharges,
        r.foodCharges,
        r.waterCharges,
        r.totalBill,
        r.paymentMethod,
        r.bookingType,
        `"${r.otaName}"`,
        r.paidAmount,
        r.pendingAmount,
        r.checkInDate,
        r.checkOutDate
      ];
      csv += row.join(',') + '\n';
    });

    csv += '\n';
    csv += 'SUMMARY TOTALS\n';
    csv += `Total Business Value,₹${aggregates.totalBusiness}\n`;
    csv += `Total Cash Received,₹${aggregates.totalCashReceived}\n`;
    csv += `Total UPI Received,₹${aggregates.totalUPIReceived}\n`;
    csv += `Total Card Received,₹${aggregates.totalCardReceived}\n`;
    csv += `Total Bank Transfer,₹${aggregates.totalBankTransfer}\n`;
    csv += `Total OTA Received,₹${aggregates.totalOTAReceived}\n`;
    csv += `Total Pending Payment,₹${aggregates.totalPendingPayment}\n`;
    csv += `Total Extra Charges,₹${aggregates.totalExtraCharges}\n`;
    csv += `Total Food Sales,₹${aggregates.totalFoodSales}\n`;
    csv += `Total Water Bottle Sales,₹${aggregates.totalWaterBottleSales}\n`;

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `daily_report_${activeRange.start}_to_${activeRange.end}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

export function exportDailyReportExcel(params: { activeRange: { start: string; end: string }; filterDateType: string; sortedRecords: any[]; aggregates: any }) {
  const { activeRange, filterDateType, sortedRecords, aggregates } = params;
    // Generate an XML-based structured Spreadsheet format readable by Excel
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
    xml += '<?mso-application progid="Excel.Sheet"?>\n';
    xml += '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"\n';
    xml += ' xmlns:o="urn:schemas-microsoft-com:office:office"\n';
    xml += ' xmlns:x="urn:schemas-microsoft-com:office:excel"\n';
    xml += ' xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"\n';
    xml += ' xmlns:html="http://www.w3.org/TR/REC-html40">\n';
    xml += ' <Styles>\n';
    xml += '  <Style ss:ID="HeaderStyle"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#4A3B32" ss:Pattern="Solid"/></Style>\n';
    xml += '  <Style ss:ID="TitleStyle"><Font ss:Size="14" ss:Bold="1" ss:Color="#C5A059"/></Style>\n';
    xml += '  <Style ss:ID="TotalStyle"><Font ss:Bold="1"/><Interior ss:Color="#F4F1EA" ss:Pattern="Solid"/></Style>\n';
    xml += ' </Styles>\n';
    xml += ' <Worksheet ss:Name="Daily Report">\n';
    xml += '  <Table>\n';
    
    // Add title
    xml += '   <Row><Cell ss:StyleID="TitleStyle"><Data ss:Type="String">DIRECTSTAY BOUTIQUE PMS - DAILY REPORT STATEMENT</Data></Cell></Row>\n';
    xml += `   <Row><Cell><Data ss:Type="String">Period: ${activeRange.start} to ${activeRange.end} | Filter: ${filterDateType.toUpperCase()}</Data></Cell></Row>\n`;
    xml += '   <Row ss:Index="4">\n';

    const headers = [
      'Booking ID', 'Guest Name', 'Owner Name', 'Room Number', 'Booking Amount', 
      'Extra Charges', 'Food Charges', 'Water Bottle Charges', 'Total Bill', 
      'Payment Method', 'Booking Type', 'OTA Name', 'Paid Amount', 'Pending Amount', 
      'Check-in Date', 'Check-out Date'
    ];

    headers.forEach(h => {
      xml += `    <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">${h}</Data></Cell>\n`;
    });
    xml += '   </Row>\n';

    sortedRecords.forEach(r => {
      xml += '   <Row>\n';
      xml += `    <Cell><Data ss:Type="String">${r.id}</Data></Cell>\n`;
      xml += `    <Cell><Data ss:Type="String">${r.guestName}</Data></Cell>\n`;
      xml += `    <Cell><Data ss:Type="String">${r.ownerName}</Data></Cell>\n`;
      xml += `    <Cell><Data ss:Type="String">${r.roomNumber}</Data></Cell>\n`;
      xml += `    <Cell><Data ss:Type="Number">${r.bookingAmount}</Data></Cell>\n`;
      xml += `    <Cell><Data ss:Type="Number">${r.extraCharges}</Data></Cell>\n`;
      xml += `    <Cell><Data ss:Type="Number">${r.foodCharges}</Data></Cell>\n`;
      xml += `    <Cell><Data ss:Type="Number">${r.waterCharges}</Data></Cell>\n`;
      xml += `    <Cell><Data ss:Type="Number">${r.totalBill}</Data></Cell>\n`;
      xml += `    <Cell><Data ss:Type="String">${r.paymentMethod}</Data></Cell>\n`;
      xml += `    <Cell><Data ss:Type="String">${r.bookingType}</Data></Cell>\n`;
      xml += `    <Cell><Data ss:Type="String">${r.otaName || 'N/A'}</Data></Cell>\n`;
      xml += `    <Cell><Data ss:Type="Number">${r.paidAmount}</Data></Cell>\n`;
      xml += `    <Cell><Data ss:Type="Number">${r.pendingAmount}</Data></Cell>\n`;
      xml += `    <Cell><Data ss:Type="String">${r.checkInDate}</Data></Cell>\n`;
      xml += `    <Cell><Data ss:Type="String">${r.checkOutDate}</Data></Cell>\n`;
      xml += '   </Row>\n';
    });

    // Totals rows
    xml += '   <Row ss:Index="' + (sortedRecords.length + 6) + '">\n';
    xml += '    <Cell ss:StyleID="TotalStyle"><Data ss:Type="String">SUMMARY TOTALS</Data></Cell>\n';
    xml += '   </Row>\n';
    
    const summaryItems = [
      ['Total Business Value', aggregates.totalBusiness],
      ['Total Cash Received', aggregates.totalCashReceived],
      ['Total UPI Received', aggregates.totalUPIReceived],
      ['Total Card Received', aggregates.totalCardReceived],
      ['Total Bank Transfer', aggregates.totalBankTransfer],
      ['Total OTA Received', aggregates.totalOTAReceived],
      ['Total Pending Payment', aggregates.totalPendingPayment],
      ['Total Extra Charges', aggregates.totalExtraCharges],
      ['Total Food Sales', aggregates.totalFoodSales],
      ['Total Water Bottle Sales', aggregates.totalWaterBottleSales],
    ];

    summaryItems.forEach(([label, val]) => {
      xml += '   <Row>\n';
      xml += `    <Cell ss:StyleID="TotalStyle"><Data ss:Type="String">${label}</Data></Cell>\n`;
      xml += `    <Cell ss:StyleID="TotalStyle"><Data ss:Type="Number">${val}</Data></Cell>\n`;
      xml += '   </Row>\n';
    });

    xml += '  </Table>\n';
    xml += ' </Worksheet>\n';
    xml += '</Workbook>\n';

    const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `daily_report_${activeRange.start}_to_${activeRange.end}.xls`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
