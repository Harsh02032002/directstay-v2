/**
 * Splits a long hotel invoice into A4 sheets before printing. Every sheet gets the full bill heading (hotel + invoice
 * meta + ledger column titles) on top and the signature box at the bottom; the totals stay with the last ledger rows.
 * Browsers only repeat a <thead> that is small, and our heading is about a third of a page, so CSS alone is not enough.
 * Runs on load (print window, preview iframe) and again on beforeprint; does nothing when the bill fits on one page.
 * Plain ES5 on purpose: this string is injected into a template literal, so it must not contain backticks or "${".
 */
export const INVOICE_PAGINATE_SCRIPT = `
(function () {
  var done = false;
  function run() {
    if (done) return;
    done = true;
    try {
      var outer = document.querySelector('.mm-outer');
      var frame = outer && outer.querySelector('table.mm-page');
      if (!frame || !frame.tHead || !frame.tFoot || !frame.tBodies[0]) return;
      var mm = 96 / 25.4;
      var pageH = 277 * mm - 30;
      outer.style.width = '190mm';
      outer.style.maxWidth = '190mm';
      var restore = function (els) { for (var k = 0; k < els.length; k++) { els[k].style.width = ''; els[k].style.maxWidth = ''; } };
      if (frame.offsetHeight <= pageH) { restore([outer]); return; }
      var cell = frame.tBodies[0].rows[0].cells[0];
      var ledger = cell.querySelector('table.mm-ledger-table');
      if (!ledger || !ledger.tBodies[0]) { restore([outer]); return; }
      var rows = Array.prototype.slice.call(ledger.tBodies[0].rows);
      var tail = Array.prototype.filter.call(cell.children, function (el) { return el !== ledger; });
      var fixed = frame.tHead.offsetHeight + frame.tFoot.offsetHeight + (ledger.tHead ? ledger.tHead.offsetHeight : 0) + 8;
      var tailH = 0;
      for (var t = 0; t < tail.length; t++) tailH += tail[t].offsetHeight;
      var chunks = [[]];
      var used = 0;
      for (var i = 0; i < rows.length; i++) {
        var h = rows[i].offsetHeight;
        var need = used + h + (i === rows.length - 1 ? tailH : 0);
        if (chunks[chunks.length - 1].length && fixed + need > pageH) { chunks.push([]); used = 0; }
        chunks[chunks.length - 1].push(rows[i]);
        used += h;
      }
      if (fixed + used + tailH > pageH) chunks.push([]);
      if (chunks.length < 2) { restore([outer]); return; }
      ledger.tBodies[0].innerHTML = '';
      for (t = 0; t < tail.length; t++) tail[t].parentNode.removeChild(tail[t]);
      var blank = outer.cloneNode(true);
      var sheets = [];
      for (var c = 0; c < chunks.length; c++) {
        var sheet = c === 0 ? outer : blank.cloneNode(true);
        var sheetLedger = sheet.querySelector('table.mm-ledger-table');
        for (var r = 0; r < chunks[c].length; r++) sheetLedger.tBodies[0].appendChild(chunks[c][r]);
        if (!chunks[c].length) sheetLedger.parentNode.removeChild(sheetLedger);
        if (c === chunks.length - 1) {
          var sheetCell = sheet.querySelector('table.mm-page').tBodies[0].rows[0].cells[0];
          for (t = 0; t < tail.length; t++) sheetCell.appendChild(tail[t]);
        }
        sheet.className += ' mm-sheet';
        if (c > 0) sheets[c - 1].parentNode.insertBefore(sheet, sheets[c - 1].nextSibling);
        sheets.push(sheet);
      }
      restore(sheets);
    } catch (e) {
      /* keep the single long sheet if anything goes wrong */
    }
  }
  if (document.readyState === 'complete') run();
  else window.addEventListener('load', run);
  window.addEventListener('beforeprint', run);
})();
`;
