

export const getIstNowParts = () => {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const get = (t: string) => parts.find(p => p.type === t)?.value || '00';
    const year = get('year');
    const month = get('month');
    const day = get('day');
    let h24 = parseInt(get('hour'), 10);
    if (Number.isNaN(h24) || h24 >= 24) h24 = 0;
    const min = get('minute');
    const hh24 = String(h24).padStart(2, '0');
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return {
      ymd: `${year}-${month}-${day}`,
      hhmm: `${hh24}:${min}`,
      displayTime: `${String(h12).padStart(2, '0')}:${min} ${ampm}`,
    };
  } catch {
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const h24 = now.getHours();
    const min = String(now.getMinutes()).padStart(2, '0');
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return {
      ymd: `${year}-${month}-${day}`,
      hhmm: `${String(h24).padStart(2, '0')}:${min}`,
      displayTime: `${String(h12).padStart(2, '0')}:${min} ${ampm}`,
    };
  }
};

export const addDaysYmd = (baseYmd: string, daysAhead: number): string => {
  const m = String(baseYmd || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) {
    return addDaysYmd(getIstNowParts().ymd, daysAhead);
  }
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + daysAhead));
  const y = dt.getUTCFullYear();
  const mo = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${mo}-${d}`;
};

export const getTodayDateStr = () => getIstNowParts().ymd;

export const getTomorrowDateStr = () => addDaysYmd(getIstNowParts().ymd, 1);

export const getFutureDateStr = (daysAhead: number, baseDateStr?: string) => {
  return addDaysYmd(baseDateStr || getIstNowParts().ymd, daysAhead);
};

export const formatDdmmyyyy = (ymd?: string): string => {
  const m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(ymd || '—');
  return `${m[3]}-${m[2]}-${m[1]}`;
};

export const to24hTime = (raw?: string, fallback = '11:00'): string => {
  const s = String(raw || '').trim().toUpperCase();
  if (!s) return fallback;
  const m12 = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (m12) {
    let h = parseInt(m12[1], 10);
    const min = m12[2];
    const ap = m12[3];
    if (ap === 'PM' && h < 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${min}`;
  }
  const m24 = s.match(/^(\d{1,2}):(\d{2})/);
  if (m24) {
    return `${String(Math.min(23, Math.max(0, parseInt(m24[1], 10)))).padStart(2, '0')}:${m24[2]}`;
  }
  return fallback;
};

export const to12hTime = (hhmm?: string, fallback = '11:00 AM'): string => {
  const s = String(hhmm || '').trim();
  if (!s) return fallback;
  if (/am|pm/i.test(s)) return s.toUpperCase();
  const m = s.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return fallback;
  const h24 = parseInt(m[1], 10);
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${m[2]} ${ampm}`;
};

export const getCurrentTimeStr = () => getIstNowParts().displayTime;
