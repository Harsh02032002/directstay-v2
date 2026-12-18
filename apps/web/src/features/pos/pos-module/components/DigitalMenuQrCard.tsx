import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Download, ExternalLink, Printer } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';

interface Props {
  hotelId: string;
  hotelName?: string;
}

const escHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

/** Real, scannable QR for the guest digital menu (`/menu/<hotelId>`), generated in the browser.
 *  General QR (guest types room/table, optional) or a room-wise QR (`?room=101`) that fixes the room. */
export const DigitalMenuQrCard: React.FC<Props> = ({ hotelId, hotelName }) => {
  const baseUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://directstay.online';
    return `${origin}/menu/${encodeURIComponent(hotelId)}`;
  }, [hotelId]);
  const [rooms, setRooms] = useState<string[]>([]);
  const [room, setRoom] = useState('');
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/public/digital-menu?hotelId=${encodeURIComponent(hotelId)}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        const list = (Array.isArray(d?.rooms) ? d.rooms : []).map((r: any) => String(r?.number ?? r?.roomNumber ?? '').trim()).filter(Boolean);
        setRooms([...new Set<string>(list)].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [hotelId]);
  const roomUrl = (r: string) => `${baseUrl}?room=${encodeURIComponent(r)}`;
  const menuUrl = room ? roomUrl(room) : baseUrl;
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(menuUrl, { width: 640, margin: 2, errorCorrectionLevel: 'M' })
      .then((url) => { if (!cancelled) { setQrDataUrl(url); setError(''); } })
      .catch(() => { if (!cancelled) setError('Could not create the QR code. Please refresh the page.'); });
    return () => { cancelled = true; };
  }, [menuUrl]);

  const name = hotelName || 'Hotel Room Service';
  const fileName = `Digital-Menu-QR-${name.replace(/[^a-z0-9]+/gi, '-')}${room ? `-Room-${room.replace(/[^a-z0-9]+/gi, '-')}` : ''}.png`;

  // One page with a QR standee for every room, each fixed to its room.
  const printAllRooms = async () => {
    if (!rooms.length) return;
    const w = window.open('', '_blank', 'width=900,height=900');
    if (!w) {
      showToast('Please allow pop-ups to print the room QR codes.', 'error');
      return;
    }
    const cards = await Promise.all(rooms.map(async (r) => {
      const img = await QRCode.toDataURL(roomUrl(r), { width: 480, margin: 2, errorCorrectionLevel: 'M' });
      return `<div class="card"><h1>${escHtml(name)}</h1><div class="room">Room ${escHtml(r)}</div><img src="${img}" alt="Room ${escHtml(r)} menu QR" /><div class="scan">SCAN TO ORDER FOOD</div><div class="sub">Your order is added to your room bill</div></div>`;
    }));
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escHtml(name)} – Room QR codes</title>
<style>
  @page { margin: 10mm; }
  body { font-family: Arial, Helvetica, sans-serif; margin: 0; }
  .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8mm; }
  .card { border: 2px solid #C49A3A; border-radius: 12px; padding: 10px; text-align: center; page-break-inside: avoid; }
  h1 { font-size: 15px; margin: 0; color: #17120F; }
  .room { font-size: 22px; font-weight: bold; color: #7A5A12; margin: 4px 0; }
  img { width: 52mm; height: 52mm; }
  .scan { font-size: 13px; font-weight: bold; letter-spacing: 1px; color: #17120F; }
  .sub { font-size: 10px; color: #555; margin-top: 2px; }
</style></head><body><div class="grid">${cards.join('')}</div><script>window.onload=function(){setTimeout(function(){window.print();},300);};</script></body></html>`);
    w.document.close();
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(menuUrl);
      showToast('Menu link copied', 'success');
    } catch {
      showToast('Could not copy. Please copy the link shown below the QR.', 'error');
    }
  };

  const printStandee = () => {
    if (!qrDataUrl) return;
    const w = window.open('', '_blank', 'width=480,height=720');
    if (!w) {
      showToast('Please allow pop-ups to print the QR standee.', 'error');
      return;
    }
    const esc = escHtml;
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(name)} – Digital Menu QR</title>
<style>
  @page { margin: 12mm; }
  body { font-family: Arial, Helvetica, sans-serif; margin: 0; display: flex; justify-content: center; }
  .card { width: 90mm; border: 2px solid #C49A3A; border-radius: 14px; padding: 18px 16px; text-align: center; }
  h1 { font-size: 20px; margin: 0 0 4px; color: #17120F; }
  .sub { font-size: 12px; color: #7A5A12; margin-bottom: 12px; }
  img { width: 62mm; height: 62mm; }
  .scan { font-size: 15px; font-weight: bold; letter-spacing: 1px; color: #17120F; margin-top: 8px; }
  ol { text-align: left; font-size: 11px; color: #333; padding-left: 18px; margin: 10px 0 6px; }
  .url { font-size: 9px; color: #666; word-break: break-all; }
</style></head><body><div class="card">
  <h1>${esc(name)}</h1>
  <div class="sub">${room ? `Room ${esc(room)} – In-Room Dining` : 'In-Room Dining &amp; Table Ordering'}</div>
  <img src="${qrDataUrl}" alt="Menu QR" />
  <div class="scan">SCAN FOR MENU</div>
  <ol><li>Scan this QR with your phone camera</li><li>Choose your dishes</li><li>${room ? 'Enter your mobile no. and place the order' : 'Enter your mobile no. (room / table no. if you have one) and order'}</li></ol>
  <div class="url">${esc(menuUrl)}</div>
</div><script>window.onload=function(){setTimeout(function(){window.print();},250);};</script></body></html>`);
    w.document.close();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
        <label htmlFor="qr-room-select" className="font-bold text-slate-700">QR for</label>
        <select
          id="qr-room-select"
          value={room}
          onChange={(e) => setRoom(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-800"
        >
          <option value="">All guests (general QR)</option>
          {rooms.map((r) => (
            <option key={r} value={r}>Room {r}</option>
          ))}
        </select>
        {rooms.length > 0 && (
          <button
            type="button"
            onClick={printAllRooms}
            className="px-3 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> Print QR for all {rooms.length} rooms
          </button>
        )}
      </div>
      <p className="text-[11px] text-slate-500 text-center">
        {room
          ? `Room ${room} QR: the room is filled in automatically. If a guest is checked in, the order goes to their room bill.`
          : 'General QR: room / table number is optional. Orders without a checked-in room are paid at the counter.'}
      </p>
      <div className="p-6 rounded-2xl bg-slate-900 text-white max-w-xs mx-auto space-y-2">
        <div className="w-48 h-48 mx-auto bg-white rounded-xl p-2 flex items-center justify-center">
          {qrDataUrl ? (
            <img src={qrDataUrl} alt={`${name} digital menu QR code`} className="w-full h-full" />
          ) : (
            <span className="text-xs text-slate-500">{error || 'Creating QR…'}</span>
          )}
        </div>
        <div className="text-xs font-bold text-amber-400">SCAN FOR LIVE MENU</div>
        <div className="text-[10px] text-slate-400">{name} • {room ? `Room ${room}` : 'Room Service & Table Ordering'}</div>
        <div className="text-[10px] text-slate-500 break-all">{menuUrl}</div>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={printStandee}
          disabled={!qrDataUrl}
          className="px-4 py-2 rounded-xl bg-slate-900 text-amber-400 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Printer className="w-3.5 h-3.5" /> Print QR Standee
        </button>
        <a
          href={qrDataUrl || undefined}
          download={fileName}
          className={`px-4 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-bold inline-flex items-center gap-1.5 ${qrDataUrl ? 'cursor-pointer' : 'pointer-events-none opacity-50'}`}
        >
          <Download className="w-3.5 h-3.5" /> Download QR
        </a>
        <button
          type="button"
          onClick={copyLink}
          className="px-4 py-2 rounded-xl bg-slate-100 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" /> Copy Menu Link
        </button>
        <a
          href={menuUrl}
          target="_blank"
          rel="noreferrer"
          className="px-4 py-2 rounded-xl bg-slate-100 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ExternalLink className="w-3.5 h-3.5" /> Open Menu
        </a>
      </div>
    </div>
  );
};

export default DigitalMenuQrCard;
