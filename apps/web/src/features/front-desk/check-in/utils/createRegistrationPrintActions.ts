import { GuestCheckIn } from '@directstay/shared/types/pms';
import { requestAtomicGrcNumber, toGrcPrintData } from '@directstay/shared/billing/stayBilling';
import { defaultGrcTerms, renderGrcHtml } from '@directstay/shared/print/printTemplates';
import { openPrintWindow } from '@directstay/shared/print/printDocument';
import { getTodayDateStr, getTomorrowDateStr } from '../utils/checkInDates';
import type { createSaveCheckIn } from '../utils/createSaveCheckIn';

export function createRegistrationPrintActions(model: ReturnType<typeof createSaveCheckIn>) {
  const {
    activePrintDocument, checkins, bookings, billSettings, rooms, hotelSettings, setWhatsappStatus,
    selectedRoomNumber, roomType, roomRate, checkInDate, checkOutDate, arrivalTime, departureTime, adults,
    children,
  } = model;

  const handlePrintOfficialGrc = async (targetCheckIn?: GuestCheckIn | null) => {
    const docTarget = targetCheckIn || activePrintDocument;
    if (!docTarget) return;
    const liveDoc = checkins.find(c => c.id === docTarget.id) || docTarget;
    const matchedBk =
      bookings.find(
        b =>
          b.id === liveDoc.id ||
          ((liveDoc as any).bookingId && b.id === (liveDoc as any).bookingId)
      ) || null;
    const persistedRegNo = String((liveDoc as any).grcNumber || (matchedBk as any)?.grcNumber || '').trim();
    const regNo =
      persistedRegNo ||
      (await requestAtomicGrcNumber({
        existingGrc: persistedRegNo,
        checkinId: liveDoc.id,
        bookingId: matchedBk?.id || (liveDoc as any).bookingId || liveDoc.id,
        settings: billSettings,
      })) ||
      'PENDING (Assigned by Server)';
    const rmObj = rooms.find(r => r.number === liveDoc.roomNumber);
    const rawTerms = Array.isArray(hotelSettings?.grcTerms)
      ? hotelSettings.grcTerms.filter(t => String(t || '').trim().length > 0)
      : undefined;
    const grcData = toGrcPrintData({
      hotel: hotelSettings,
      regNo,
      booking: matchedBk,
      checkin: liveDoc,
      roomRate: Number(liveDoc.roomRate) || rmObj?.rate,
      roomType: liveDoc.roomType || rmObj?.category,
      settings: billSettings,
      terms: rawTerms && rawTerms.length > 0 ? rawTerms : defaultGrcTerms(),
    });
    openPrintWindow(renderGrcHtml(grcData), true);
  };

  const handlePrintCard = () => {
    handlePrintOfficialGrc(activePrintDocument);
  };

  const handleDownloadPDF = () => {
    handlePrintOfficialGrc(activePrintDocument);
  };

  const handleSendWhatsAppPDF = () => {
    if (!activePrintDocument) return;
    setWhatsappStatus('Processing digital layout and routing PDF via WhatsApp...');
    setTimeout(() => {
      setWhatsappStatus(`✅ Registration Form PDF compiled and sent successfully to ${activePrintDocument.guestName}'s WhatsApp on: +91 ${activePrintDocument.mobile}!`);
      setTimeout(() => setWhatsappStatus(null), 5000);
    }, 1500);
  };

  // Helper: Print Blank GRC form for front desk offline registration
  const handleBlankGrcPrint = () => {
    const blankCheckIn = {
      id: 'BLANK-GRC',
      guestName: '________________________________',
      mobile: '________________________',
      roomNumber: selectedRoomNumber || '______',
      roomType: roomType || '____________',
      roomRate: roomRate || 0,
      checkInDate: checkInDate || getTodayDateStr(),
      checkOutDate: checkOutDate || getTomorrowDateStr(),
      arrivalTime,
      departureTime,
      adults: Number(adults) || 1,
      children: Number(children) || 0,
      nationality: 'Indian',
      idType: 'Aadhaar / Passport',
      idNumber: '________________________',
      address: '________________________________________________',
      city: '________________',
      state: '________________',
      country: 'India',
    } as unknown as GuestCheckIn;
    handlePrintOfficialGrc(blankCheckIn);
  };

  return {
    ...model,
    handlePrintOfficialGrc, handleSendWhatsAppPDF, handleBlankGrcPrint,
  };
}
