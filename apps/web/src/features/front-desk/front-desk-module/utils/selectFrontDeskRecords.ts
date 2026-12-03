import { GuestPerson } from '@directstay/shared/types/hub';
import { SAMPLE_AADHAAR_SVG_URL } from '../../../../data/initialData';
import type { createBookingSubmit } from '../utils/createBookingSubmit';

export function selectFrontDeskRecords(model: ReturnType<typeof createBookingSubmit>) {
  const {
    bookings, search, sourceFilter, statusFilter, fdDatePreset, fdFromDate, fdToDate, checkins, docSearch,
    docCategory, rooms,
  } = model;

  const filteredBookings = bookings.filter((b) => {
    const q = search.toLowerCase();
    const matchText =
      !q ||
      b.customerName.toLowerCase().includes(q) ||
      b.bookingNo.toLowerCase().includes(q) ||
      b.mobile.includes(q) ||
      b.roomNumbers.some((r) => r.includes(q));
    const matchSource = sourceFilter === 'ALL' || b.source === sourceFilter;
    const matchStatus = statusFilter === 'ALL' || b.status === statusFilter;

    let matchDate = true;
    if (fdDatePreset !== 'all' || fdFromDate || fdToDate) {
      const ci = String(b.checkInDate || '').slice(0, 10);
      const co = String(b.checkOutDate || '').slice(0, 10);
      const bo = String(b.bookedOn || '').slice(0, 10);
      const dates = [ci, co, /^\d{4}-\d{2}-\d{2}$/.test(bo) ? bo : ''].filter(Boolean);
      if (dates.length > 0) {
        const overlapsStay =
          ci && co && fdFromDate && fdToDate ? ci <= fdToDate && co >= fdFromDate : false;
        const anyInRange = dates.some(
          (d) => (!fdFromDate || d >= fdFromDate) && (!fdToDate || d <= fdToDate)
        );
        matchDate = overlapsStay || anyInRange;
      }
    }

    return matchText && matchSource && matchStatus && matchDate;
  });

  const allGuestsWithDocs = (() => {
    const items = bookings.flatMap((b) => {
      const safeRooms =
        Array.isArray(b.roomNumbers) && b.roomNumbers.length > 0
          ? b.roomNumbers
          : [(b as any).roomNumber || (b as any).room || '101'];

      const linkedChk = checkins.find(
        (c) =>
          c.id === b.id ||
          c.id === b.bookingNo ||
          (c as any).bookingId === b.id ||
          (c.roomNumber === safeRooms[0] &&
            c.checkInDate === b.checkInDate &&
            c.guestName === b.customerName)
      );

      const fallbackDocImg =
        (b as any).idProofFileData ||
        (b as any).aadhaarUploadData ||
        (b as any).documentImageUrl ||
        linkedChk?.idProofFileData ||
        linkedChk?.aadhaarUploadData ||
        linkedChk?.passportUploadData ||
        linkedChk?.guestPhotoData;

      const fallbackDocNum =
        (b as any).idProofNumber ||
        (b as any).aadhaarNumber ||
        linkedChk?.idNumber ||
        linkedChk?.aadhaarNumber ||
        linkedChk?.passportNumber ||
        '';

      const fallbackDocType =
        (b as any).idProofType ||
        linkedChk?.idType ||
        'Aadhaar Card';

      const guestList: GuestPerson[] =
        Array.isArray(b.guests) && b.guests.length > 0
          ? b.guests
          : [
              {
                id: `gst-${b.id}`,
                name: b.customerName || (b as any).guestName || 'Guest',
                phone: b.mobile || (b as any).phone || '',
                email: b.email || '',
                gender: 'Male',
                age: 30,
                dob: '',
                isAdult: true,
                documentType: fallbackDocType as any,
                documentNumber: fallbackDocNum,
                documentImageUrl: fallbackDocImg,
              } as GuestPerson,
            ];

      return guestList.map((g, idx) => ({
        guest: {
          ...g,
          documentType: (g.documentType || (idx === 0 ? fallbackDocType : 'Aadhaar Card')) as any,
          documentNumber: g.documentNumber || (idx === 0 ? fallbackDocNum : ''),
          documentImageUrl:
            g.documentImageUrl || (idx === 0 ? fallbackDocImg : undefined),
        },
        booking: b,
        roomDisplay: safeRooms.join(', '),
      }));
    });

    // Sort so guests with actual uploaded document images appear first!
    return items.sort((a, b) => {
      const aHasImg = Boolean(
        a.guest.documentImageUrl && a.guest.documentImageUrl !== SAMPLE_AADHAAR_SVG_URL
      );
      const bHasImg = Boolean(
        b.guest.documentImageUrl && b.guest.documentImageUrl !== SAMPLE_AADHAAR_SVG_URL
      );
      if (aHasImg && !bHasImg) return -1;
      if (!aHasImg && bHasImg) return 1;
      return 0;
    });
  })();

  const filteredGuestsWithDocs = allGuestsWithDocs.filter(({ guest, booking, roomDisplay }) => {
    const q = docSearch.toLowerCase().trim();
    const matchesSearch =
      !q ||
      guest.name.toLowerCase().includes(q) ||
      booking.bookingNo.toLowerCase().includes(q) ||
      guest.phone.includes(q) ||
      roomDisplay.toLowerCase().includes(q) ||
      (guest.documentNumber && guest.documentNumber.toLowerCase().includes(q));

    const matchesCategory =
      docCategory === 'All' ||
      guest.documentType.toLowerCase().includes(docCategory.toLowerCase());

    return matchesSearch && matchesCategory;
  });

  const inhouseBookings = bookings.filter((b) => b.isCheckedIn && !b.isCheckedOut);
  const preArrivalBookings = bookings.filter(
    (b) => !b.isCheckedIn && !b.isCheckedOut && b.status !== 'Cancelled' && b.status !== 'No-Show'
  );
  const availableCleanRooms = rooms.filter((r) => r.status === 'Available' && r.cleaningStatus === 'Clean');

  return {
    ...model,
    inhouseBookings, preArrivalBookings, filteredBookings, availableCleanRooms, filteredGuestsWithDocs,
  };
}
