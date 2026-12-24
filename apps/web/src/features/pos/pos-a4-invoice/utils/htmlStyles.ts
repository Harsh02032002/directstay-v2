export function buildPosA4InvoiceStyles(hasCustomerDetails: boolean): string {
  return `
    @page { size: A4 portrait; margin: 10mm; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #17120F;
      font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
      font-size: 12px;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      width: 100%;
      max-width: 190mm;
      margin: 0 auto;
      background: #ffffff;
      border: 1.5px solid #C49A3A;
      border-radius: 6px;
      overflow: hidden;
    }
    .header {
      background: #17120F;
      color: #ffffff;
      padding: 16px 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
    }
    .brand-left {
      display: flex;
      align-items: center;
      gap: 14px;
      min-width: 0;
    }
    .hotel-logo {
      width: 58px;
      height: 58px;
      object-fit: contain;
      background: #ffffff;
      border-radius: 8px;
      padding: 4px;
      border: 1px solid #C49A3A;
      flex-shrink: 0;
    }
    .hotel-name {
      font-family: Georgia, serif;
      font-size: 20px;
      font-weight: 700;
      color: #F5D88A;
      margin: 0;
      line-height: 1.2;
    }
    .outlet-sub {
      font-size: 10.5px;
      color: #E2D5C1;
      text-transform: uppercase;
      letter-spacing: 0.8px;
      margin-top: 2px;
    }
    .hotel-meta {
      font-size: 10.5px;
      color: #D8CBB8;
      margin-top: 4px;
      line-height: 1.4;
    }
    .doc-badge-box {
      text-align: right;
      flex-shrink: 0;
    }
    .doc-title {
      display: inline-block;
      background: #C49A3A;
      color: #17120F;
      font-weight: 800;
      font-size: 10.5px;
      letter-spacing: 0.6px;
      padding: 4px 10px;
      border-radius: 4px;
      text-transform: uppercase;
    }
    .inv-num-hero {
      font-family: 'Courier New', Consolas, monospace;
      font-size: 15px;
      font-weight: 800;
      color: #ffffff;
      margin-top: 6px;
    }
    .gstin-pill {
      font-family: 'Courier New', Consolas, monospace;
      font-size: 10.5px;
      color: #F5D88A;
      margin-top: 3px;
    }
    .body {
      padding: 16px 20px 18px;
    }
    .info-grid {
      display: grid;
      grid-template-columns: ${hasCustomerDetails ? '1fr 1fr' : '1fr'};
      gap: 14px;
      margin-bottom: 16px;
    }
    .info-card {
      background: #FAF7F2;
      border: 1px solid #E5D9C3;
      border-radius: 6px;
      padding: 10px 12px;
    }
    .info-card h4 {
      margin: 0 0 8px 0;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.8px;
      color: #8B691E;
      border-bottom: 1px solid #E8DEC8;
      padding-bottom: 4px;
    }
    .kv-tbl {
      width: 100%;
      border-collapse: collapse;
      font-size: 11px;
    }
    .kv-tbl td {
      padding: 2.5px 0;
      vertical-align: top;
    }
    .kv-lbl {
      color: #6B5B47;
      width: 42%;
      padding-right: 8px;
    }
    .kv-val {
      color: #17120F;
      font-weight: 600;
      text-align: right;
      word-break: break-word;
    }
    .items-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 14px;
      font-size: 11.5px;
    }
    .items-table thead th {
      background: #261C15;
      color: #F5D88A;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      padding: 8px 8px;
      text-align: left;
      border: 1px solid #261C15;
    }
    .items-table tbody td {
      padding: 7px 8px;
      border: 1px solid #E2D9CB;
      vertical-align: top;
    }
    .items-table tbody tr:nth-child(even) {
      background: #FCFBF8;
    }
    .item-name {
      font-weight: 700;
      color: #17120F;
    }
    .item-meta {
      font-size: 10px;
      color: #6B5B47;
      margin-top: 2px;
    }
    .badge {
      display: inline-block;
      background: #FEF3C7;
      color: #92400E;
      border: 1px solid #F59E0B;
      border-radius: 3px;
      padding: 0 4px;
      font-size: 9.5px;
      font-weight: 700;
      vertical-align: middle;
    }
    .summary-grid {
      display: grid;
      grid-template-columns: 1.15fr 0.85fr;
      gap: 14px;
      align-items: start;
    }
    .words-box {
      background: #FAF7F2;
      border: 1px solid #E5D9C3;
      border-radius: 6px;
      padding: 10px 12px;
      margin-bottom: 10px;
    }
    .words-label {
      font-size: 9.5px;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #8B691E;
      font-weight: 700;
      margin-bottom: 3px;
    }
    .words-text {
      font-size: 11px;
      font-weight: 700;
      color: #17120F;
    }
    .pay-box {
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-radius: 6px;
      padding: 10px 12px;
    }
    .pay-row {
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      padding: 2px 0;
    }
    .totals-tbl {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #DFD3BA;
      border-radius: 6px;
      overflow: hidden;
      font-size: 11.5px;
    }
    .totals-tbl td {
      padding: 6px 10px;
      border-bottom: 1px solid #ECE3D3;
    }
    .totals-tbl tr.grand td {
      background: #17120F;
      color: #F5D88A;
      font-weight: 800;
      font-size: 13.5px;
      border-bottom: none;
      padding: 9px 10px;
    }
    .totals-tbl tr.due td {
      background: #FEF2F2;
      color: #B91C1C;
      font-weight: 700;
    }
    .footer {
      margin-top: 20px;
      padding-top: 12px;
      border-top: 1px dashed #D4C5AA;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
      font-size: 10px;
      color: #6B5B47;
    }
    .sig-box {
      text-align: center;
      min-width: 170px;
    }
    .sig-line {
      border-top: 1px solid #17120F;
      margin-top: 28px;
      padding-top: 4px;
      font-weight: 700;
      color: #17120F;
      font-size: 10.5px;
    }
    .split-header {
      padding: 12px 18px 10px;
      color: #000;
      font-size: 11.5px;
      line-height: 1.5;
      border-bottom: 1.5px solid #17120F;
    }
    .split-gst { text-align: right; font-weight: 700; }
    .split-row { display: flex; align-items: center; gap: 10px; }
    .split-logo { width: 150px; flex-shrink: 0; }
    .split-logo img { display: block; max-width: 150px; max-height: 92px; width: auto; height: auto; object-fit: contain; }
    .split-center { flex: 1; text-align: center; }
    .split-name { font-family: Georgia, serif; font-size: 21px; font-weight: 700; letter-spacing: 0.5px; }
    .split-tag { font-size: 12px; font-style: italic; }
    .split-bottom { display: flex; justify-content: space-between; align-items: flex-end; gap: 14px; margin-top: 6px; }
    .split-right { text-align: right; font-weight: 600; flex-shrink: 0; }
    .split-title {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 6px 18px;
      border-bottom: 1px solid #E5D9C3;
      font-weight: 800;
      font-size: 11.5px;
      color: #17120F;
    }
    .split-title-no { font-family: 'Courier New', Consolas, monospace; }
    .center { text-align: center; }
    .right { text-align: right; }
    .bold { font-weight: 700; }
    .mono { font-family: 'Courier New', Consolas, monospace; }
    .num { width: 32px; color: #6B5B47; font-weight: 700; }
  </style>
`;
}
