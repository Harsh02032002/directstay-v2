import { Room, GuestCheckIn, ExtraCharge } from '@directstay/shared/types/pms';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { stayNights } from '@directstay/shared/billing/folioCollector';

export function computeExtraPersonForOccupancy(
  numGuests: number,
  room?: Pick<Room, 'baseOccupancy' | 'extraPersonCharge'> | null,
  fallbackRate = 500
): { hasExtraPerson: boolean; extraPersonCount: number; extraPersonRate: number } {
  const baseOccupancy = Math.max(1, Number(room?.baseOccupancy) || 2);
  const extraCount = Math.max(0, Math.floor(Number(numGuests) || 1) - baseOccupancy);
  const rate = Math.max(
    0,
    Number(room?.extraPersonCharge) > 0 ? Number(room?.extraPersonCharge) : Number(fallbackRate) || 500
  );
  return {
    hasExtraPerson: extraCount > 0,
    extraPersonCount: extraCount,
    extraPersonRate: rate,
  };
}

export function buildEditedGuestDraftCheckin(params: {
  guest: GuestCheckIn;
  roomNumber: string;
  checkInDate: string;
  checkOutDate: string;
  numGuests: number;
  roomRate: number;
  hasExtraBed: boolean;
  extraBedCount: number;
  extraBedRate: number;
  hasExtraPerson: boolean;
  extraPersonCount: number;
  extraPersonRate: number;
  extraCharges: ExtraCharge[];
  discount: number;
  gstEnabled: boolean;
  gstRate: number;
  isInclusive: boolean;
}): {
  draftCheckin: GuestCheckIn;
  draftNights: number;
  effectiveExtraBedNights: number;
  effectiveExtraPersonNights: number;
  extraPersonChargeApplied: number;
} {
  const { guest } = params;
  const origNights = stayNights(guest.checkInDate, guest.checkOutDate, undefined, String((guest as any).arrivalTime || (guest as any).checkInTime || ''));
  const draftNights = stayNights(
    params.checkInDate || guest.checkInDate,
    params.checkOutDate || guest.checkOutDate,
    undefined,
    String((guest as any).arrivalTime || (guest as any).checkInTime || '')
  );

  // Recalculate Extra Bed & Extra Person nights whenever stay dates change (BUG-P2-02)
  const datesChanged = draftNights !== origNights;
  const effectiveExtraBedNights =
    datesChanged || !guest.extraBedNights ? draftNights : Math.max(1, Number(guest.extraBedNights) || draftNights);
  const effectiveExtraPersonNights =
    datesChanged || !guest.extraPersonNights
      ? draftNights
      : Math.max(1, Number(guest.extraPersonNights) || draftNights);

  const ebCount = params.hasExtraBed ? Math.max(1, Number(params.extraBedCount) || 1) : 0;
  const ebRate = Math.max(0, Number(params.extraBedRate) || 0);
  const ebTotal = params.hasExtraBed ? r2(ebCount * ebRate * effectiveExtraBedNights) : 0;

  const epCount = params.hasExtraPerson ? Math.max(1, Number(params.extraPersonCount) || 1) : 0;
  const epRate = Math.max(0, Number(params.extraPersonRate) || 0);
  const epApplied = params.hasExtraPerson ? r2(epCount * epRate * effectiveExtraPersonNights) : 0;

  const cleanRoomRate = Math.max(0, Number(params.roomRate) || 0);
  const cleanDiscount = Math.max(0, Number(params.discount) || 0);
  const cleanNumGuests = Math.max(1, Math.floor(Number(params.numGuests) || 1));

  const draftCheckin: GuestCheckIn = {
    ...guest,
    roomNumber: params.roomNumber || guest.roomNumber,
    checkInDate: params.checkInDate || guest.checkInDate,
    checkOutDate: params.checkOutDate || guest.checkOutDate,
    numGuests: cleanNumGuests,
    adults: cleanNumGuests,
    roomRate: cleanRoomRate,
    hasExtraBed: params.hasExtraBed,
    extraBedCount: ebCount,
    extraBedRate: ebRate,
    extraBedNights: effectiveExtraBedNights,
    extraBedTotal: ebTotal,
    hasExtraPerson: params.hasExtraPerson,
    extraPersonCount: epCount,
    extraPersonRate: epRate,
    extraPersonNights: effectiveExtraPersonNights,
    extraPersonChargeApplied: epApplied,
    extraCharges: params.extraCharges,
    discount: cleanDiscount,
    discountAmount: cleanDiscount,
    isWithoutGst: !params.gstEnabled,
    gstRate: params.gstRate,
    roomRateIncludesGst: params.isInclusive,
    bookedRooms:
      Array.isArray(guest.bookedRooms) && guest.bookedRooms.length > 0
        ? guest.bookedRooms.map((br, idx) =>
            idx === 0
              ? {
                  ...br,
                  roomNumber: params.roomNumber || br.roomNumber,
                  rate: cleanRoomRate,
                  guestsCount: cleanNumGuests,
                  extraGuestsCount: epCount,
                  extraPersonChargeApplied: epApplied,
                  hasExtraBed: params.hasExtraBed,
                  extraBedCount: ebCount,
                  extraBedRate: ebRate,
                  extraBedNights: effectiveExtraBedNights,
                  extraBedTotal: ebTotal,
                }
              : br
          )
        : guest.bookedRooms,
  };

  return {
    draftCheckin,
    draftNights,
    effectiveExtraBedNights,
    effectiveExtraPersonNights,
    extraPersonChargeApplied: epApplied,
  };
}
