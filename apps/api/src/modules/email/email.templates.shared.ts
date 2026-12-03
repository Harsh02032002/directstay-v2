/**
 * Shared HTML email shell, formatting helpers, and types for DirectStay email templates.
 */
export interface EmailDispatchOptions {
  to: string;
  subject: string;
  text: string;
  html?: string;
  eventType?: string;
  hotelId?: string;
}


export interface EmailDetailRow {
  label: string;
  value: string;
  labelColor?: string;
  valueColor?: string;
  mono?: boolean;
  boldLabel?: boolean;
  topBorder?: boolean;
  large?: boolean;
  small?: boolean;
}


export const SUPPORT_EMAIL = 'mail@directstay.online';
export const SUPPORT_WHATSAPP = '+91 7978563771';


export function escHtml(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}


export function fmtInr(n: unknown): string {
  const num = Number(n || 0);
  return `₹${(Number.isFinite(num) ? num : 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}


export function renderSummaryTable(rows: EmailDetailRow[]): string {
  const trHtml = rows
    .map((row, idx) => {
      const labelColor = row.labelColor || '#64748B';
      const valueColor = row.valueColor || '#1E293B';
      const topBorderStyle = row.topBorder
        ? 'border-top:1px solid #CBD5E1;'
        : idx > 0
        ? 'border-top:1px solid #EEF2F6;'
        : '';
      const padTop = row.topBorder ? '11px' : '8px';
      const padBottom = '8px';
      const labelFontSize = row.large ? '14px' : row.small ? '12px' : '13px';
      const valFontSize = row.large ? '15.5px' : row.small ? '12px' : '13.5px';
      const labelWeight = row.boldLabel || row.large ? 'font-weight:600;' : 'font-weight:500;';
      const monoFont = row.mono ? 'font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;' : '';
      return `
        <tr style="${topBorderStyle}">
          <td class="ds-kv-label" style="width:44%;vertical-align:top;padding:${padTop} 10px ${padBottom} 0;color:${labelColor};font-size:${labelFontSize};${labelWeight}text-align:left;line-height:1.45;word-break:break-word;overflow-wrap:break-word;">${escHtml(row.label)}</td>
          <td class="ds-kv-val" style="width:56%;vertical-align:top;padding:${padTop} 0 ${padBottom} 10px;color:${valueColor};font-size:${valFontSize};font-weight:600;${monoFont}text-align:right;line-height:1.45;word-break:break-word;overflow-wrap:anywhere;">${escHtml(row.value)}</td>
        </tr>`;
    })
    .join('');

  return `
    <table role="presentation" class="ds-kv-table" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;table-layout:fixed;border-collapse:collapse;font-size:13px;">
      <tbody>${trHtml}</tbody>
    </table>`;
}


export function wrapEmailShell(params: {
  brandTitle: string;
  brandSubtitle: string;
  bodyHtml: string;
  footerHtml?: string;
}): string {
  const footer =
    params.footerHtml ||
    `DirectStay Cloud Support: <a href="mailto:${SUPPORT_EMAIL}" style="color:#2C5263;text-decoration:none;font-weight:600;word-break:break-word;">${SUPPORT_EMAIL}</a> &nbsp;•&nbsp; WhatsApp Desk: <strong style="color:#334155;white-space:nowrap;">${SUPPORT_WHATSAPP}</strong>`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <style type="text/css">
    body, table, td, p, a, div {
      -webkit-text-size-adjust: 100%;
      -ms-text-size-adjust: 100%;
      box-sizing: border-box;
    }
    table, td {
      mso-table-lspace: 0pt;
      mso-table-rspace: 0pt;
    }
    @media only screen and (max-width: 600px) {
      .ds-outer-pad { padding: 12px 8px !important; }
      .ds-card { width: 100% !important; max-width: 100% !important; border-radius: 14px !important; }
      .ds-header { padding: 20px 16px !important; }
      .ds-header h1 { font-size: 20px !important; }
      .ds-body { padding: 20px 16px !important; font-size: 14px !important; }
      .ds-box { padding: 14px !important; border-radius: 10px !important; }
      .ds-footer { padding: 14px 16px !important; }
      .ds-kv-table, .ds-kv-table tbody, .ds-kv-table tr {
        display: block !important;
        width: 100% !important;
      }
      .ds-kv-table tr {
        padding: 8px 0 !important;
        border-top: 1px solid #EEF2F6 !important;
      }
      .ds-kv-table tr:first-child {
        border-top: none !important;
        padding-top: 2px !important;
      }
      .ds-kv-label {
        display: block !important;
        width: 100% !important;
        padding: 0 0 2px 0 !important;
        font-size: 11px !important;
        text-align: left !important;
        text-transform: uppercase !important;
        letter-spacing: 0.4px !important;
      }
      .ds-kv-val {
        display: block !important;
        width: 100% !important;
        padding: 0 !important;
        font-size: 14px !important;
        text-align: left !important;
        word-break: break-word !important;
        overflow-wrap: anywhere !important;
      }
      .ds-split-cell {
        display: block !important;
        width: 100% !important;
        text-align: left !important;
        padding: 3px 0 !important;
      }
      .ds-cta {
        display: block !important;
        width: 100% !important;
        text-align: center !important;
        padding: 13px 16px !important;
      }
      .ds-otp {
        font-size: 26px !important;
        letter-spacing: 6px !important;
      }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#F4F6F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#334155;">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;border-collapse:collapse;background-color:#F4F6F9;">
    <tr>
      <td class="ds-outer-pad" align="center" style="padding:26px 12px;">
        <table role="presentation" class="ds-card" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-top:3px solid #C6A15B;border-radius:16px;border-collapse:separate;box-shadow:0 4px 20px rgba(15,23,42,0.04);">
          <tr>
            <td class="ds-header" style="background:#FAFBFD;background-image:linear-gradient(180deg,#FFFFFF 0%,#F5F7FA 100%);padding:26px 24px 22px;text-align:center;border-bottom:1px solid #EAEFF5;border-radius:13px 13px 0 0;">
              <div style="display:inline-block;background:#F9F5EB;border:1px solid #E8DCC0;color:#8E6B29;font-size:10px;font-weight:700;letter-spacing:1.3px;text-transform:uppercase;padding:4px 12px;border-radius:999px;margin-bottom:10px;line-height:1.3;">${escHtml(params.brandSubtitle)}</div>
              <h1 style="color:#1E293B;margin:0;font-size:23px;font-family:Georgia,'Times New Roman',serif;font-weight:600;line-height:1.25;letter-spacing:-0.2px;word-break:break-word;">${escHtml(params.brandTitle)}</h1>
            </td>
          </tr>
          <tr>
            <td class="ds-body" style="padding:26px 26px 22px;color:#334155;line-height:1.65;font-size:14px;word-break:break-word;overflow-wrap:break-word;">
              ${params.bodyHtml}
            </td>
          </tr>
          <tr>
            <td class="ds-footer" style="background:#FAFBFD;padding:16px 24px;border-top:1px solid #EAEFF5;border-radius:0 0 15px 15px;font-size:12px;color:#64748B;text-align:center;line-height:1.6;word-break:break-word;">
              <div>${footer}</div>
              <div style="margin-top:4px;font-size:11px;color:#94A3B8;">DirectStay. Cloud Hospitality Suite</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
