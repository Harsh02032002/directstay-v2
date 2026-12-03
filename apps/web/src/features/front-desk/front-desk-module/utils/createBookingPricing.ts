import { BookingRecord, PaymentStatus, RoomAsset } from '@directstay/shared/types/hub';
import { r2 } from '@directstay/shared/billing/billCalculator';
import type { useFrontDeskModule } from '../hooks/useFrontDeskModule';

export function createBookingPricing(model: ReturnType<typeof useFrontDeskModule>) {
  const {
    setRequirements, assetGroups, requirements, nights, rooms, numGuests, extraBeds, extraPersonRate,
    discountType, discountValue, gstInvoice, configuredRoomGst,
  } = model;

  const handleToggleRoomChip = (reqId: string, roomNumber: string) => {
    setRequirements((prev) => {
      const targetReq = prev.find((r) => r.id === reqId);
      const isRemoving = targetReq?.assignedRooms.includes(roomNumber);
      return prev.map((req) => {
        if (req.id !== reqId) {
          // Ensure a physical room number is never assigned to two requirement rows simultaneously
          if (!isRemoving && req.assignedRooms.includes(roomNumber)) {
            const filtered = req.assignedRooms.filter((r) => r !== roomNumber);
            return {
              ...req,
              assignedRooms: filtered,
              qty: Math.max(1, filtered.length),
            };
          }
          return req;
        }
        const updatedRooms = isRemoving
          ? req.assignedRooms.filter((r) => r !== roomNumber)
          : [...req.assignedRooms, roomNumber];
        return {
          ...req,
          assignedRooms: updatedRooms,
          qty: Math.max(1, updatedRooms.length),
        };
      });
    });
  };

  const handleAddCategoryRow = () => {
    const defaultGrp = assetGroups[0];
    setRequirements((prev) => [
      ...prev,
      {
        id: `req-${Date.now()}`,
        categoryName: defaultGrp?.name || 'Standard',
        qty: 1,
        planName: 'Only Rooms',
        unitPrice: defaultGrp?.basePrice || 2000,
        assignedRooms: [],
      },
    ]);
  };

  const baseRoomTariffSubtotal = requirements.reduce(
    (sum, r) => sum + r.unitPrice * Math.max(1, r.assignedRooms.length || r.qty) * nights,
    0
  );

  // Calculate Extra Pax / Extra Bed Fee automatically when guests or extra beds increase
  const allSelectedRoomNumbers = Array.from(new Set(requirements.flatMap((r) => r.assignedRooms)));
  const selectedRoomObjects = allSelectedRoomNumbers
    .map((rn) => rooms.find((rm) => rm.number === rn))
    .filter((rm): rm is RoomAsset => Boolean(rm));
  const totalRoomsCount = Math.max(
    1,
    allSelectedRoomNumbers.length || requirements.reduce((sum, r) => sum + Math.max(1, r.qty), 0)
  );
  const totalBaseOccupancy =
    selectedRoomObjects.length > 0
      ? selectedRoomObjects.reduce((sum, rm) => sum + (Number(rm.baseOccupancy) > 0 ? Number(rm.baseOccupancy) : 2), 0)
      : totalRoomsCount * 2;
  const extraPaxByGuests = Math.max(0, numGuests - totalBaseOccupancy);
  const extraPaxCount = Math.max(extraPaxByGuests, extraBeds);
  const defaultRoomExtraCharge =
    selectedRoomObjects.length > 0 && Number(selectedRoomObjects[0].extraPersonCharge) > 0
      ? Number(selectedRoomObjects[0].extraPersonCharge)
      : Number(rooms[0]?.extraPersonCharge) > 0
      ? Number(rooms[0]?.extraPersonCharge)
      : 500;
  const extraPaxRatePerNight = extraPersonRate > 0 ? extraPersonRate : defaultRoomExtraCharge;
  const extraPaxSubtotal = extraPaxCount * extraPaxRatePerNight * nights;

  const roomSubtotal = baseRoomTariffSubtotal + extraPaxSubtotal;
  const discountAmount =
    discountType === 'flat' ? discountValue : Math.round((roomSubtotal * discountValue) / 100);
  const taxableAmount = Math.max(0, roomSubtotal - discountAmount);
  const taxRate = gstInvoice ? configuredRoomGst : 0;
  const taxAmount = r2((taxableAmount * taxRate) / 100);
  const totalPayable = r2(taxableAmount + taxAmount);

  const getPaymentStatusBadge = (b: BookingRecord): { label: PaymentStatus; cls: string } => {
    if (b.status === 'Cancelled' && (b.refundAmount || 0) > 0) {
      return { label: 'Refunded', cls: 'bg-purple-100 text-purple-800 border-purple-200' };
    }
    if (b.dueAmount <= 0 && b.amountPaid > 0) {
      return { label: 'Fully Paid', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
    }
    if (b.amountPaid > 0 && !b.isCheckedIn) {
      return { label: 'Advance Paid', cls: 'bg-amber-100 text-amber-900 border-amber-300' };
    }
    if (b.amountPaid > 0) {
      return { label: 'Partially Paid', cls: 'bg-blue-100 text-blue-800 border-blue-200' };
    }
    return { label: 'Unpaid', cls: 'bg-rose-100 text-rose-800 border-rose-200' };
  };

  return {
    ...model,
    totalPayable, extraPaxCount, extraPaxRatePerNight, extraPaxSubtotal, roomSubtotal, discountAmount,
    taxRate, taxAmount, getPaymentStatusBadge, totalBaseOccupancy, totalRoomsCount, handleAddCategoryRow,
    handleToggleRoomChip, baseRoomTariffSubtotal,
  };
}
