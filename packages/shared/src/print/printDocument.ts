/**
 * Thermal receipts (80mm KOT / food bill): sets the printed page to the receipt's own length, so the printer or
 * "Save as PDF" gets one 80mm-wide page. CSS `size: 80mm auto` is not valid, and browsers then fell back to A4.
 * Call it once the receipt is laid out, just before print().
 */
export function fitThermalPageToContent(doc: Document, widthMm = 80, marginMm = 2): void {
  try {
    // Height of the receipt itself (not of the window it sits in, which can be taller than the receipt).
    const body = doc.body;
    const cs = body ? doc.defaultView?.getComputedStyle(body) : null;
    const px = body
      ? body.getBoundingClientRect().height + (parseFloat(cs?.marginTop || '0') || 0) + (parseFloat(cs?.marginBottom || '0') || 0)
      : doc.documentElement?.scrollHeight || 0;
    // 96 CSS px = 25.4 mm; a few mm extra so the last line never spills onto a second page.
    const heightMm = Math.max(widthMm, Math.ceil((px * 25.4) / 96) + marginMm * 2 + 6);
    const style = doc.createElement('style');
    style.setAttribute('data-thermal-page', '');
    style.textContent = `@page { size: ${widthMm}mm ${heightMm}mm; margin: ${marginMm}mm; }`;
    (doc.head || doc.documentElement).appendChild(style);
  } catch {
    /* keep the document's own page rule */
  }
}

/** Web-only helper: opens a print window with the given full HTML document (Print / Save as PDF). */
export function openPrintWindow(
  html: string,
  autoPrint = true,
  thermal?: { widthMm: number; marginMm: number }
): void {
  const w = window.open('', '_blank', 'width=900,height=1100');
  if (!w) {
    alert('Please allow pop-ups to print this document.');
    return;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
  if (autoPrint) {
    const run = () => {
      try {
        if (thermal) fitThermalPageToContent(w.document, thermal.widthMm, thermal.marginMm);
        w.focus();
        w.print();
      } catch {
        /* ignore */
      }
    };
    if (w.document.readyState === 'complete') setTimeout(run, 300);
    else w.addEventListener('load', () => setTimeout(run, 300));
  }
}
