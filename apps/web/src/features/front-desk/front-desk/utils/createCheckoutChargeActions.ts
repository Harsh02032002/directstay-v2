import { GuestCheckIn, PosOrder, ExtraCharge } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import type { useCheckoutConfirmation } from '../hooks/useCheckoutConfirmation';

export function createCheckoutChargeActions(model: ReturnType<typeof useCheckoutConfirmation>) {
  const {
    checkoutConfirmGuest, coDamageAmount, coDamageDesc, setCheckoutConfirmGuest, onUpdateCheckins,
    checkins, setCoDamageDesc, setCoDamageAmount, onUpdatePosOrders, posOrders,
  } = model;

  const handleAddFineToConfirmGuest = () => {
    if (!checkoutConfirmGuest) return;
    const amt = Math.max(0, Number(coDamageAmount) || 0);
    if (amt <= 0) {
      showToast('Please enter a Room Damage / Fine Amount (₹) greater than 0.', 'warning');
      return;
    }
    const desc = coDamageDesc.trim() || 'Room Damage / Breakage Penalty';
    const newFine: ExtraCharge = {
      id: `EC-FINE-${Date.now()}`,
      category: 'Damage',
      description: `Damage Fine: ${desc}`,
      amount: amt,
      dateTime: new Date().toISOString()
    };
    const updatedGuest: GuestCheckIn = {
      ...checkoutConfirmGuest,
      extraCharges: [...(checkoutConfirmGuest.extraCharges || []), newFine]
    };
    setCheckoutConfirmGuest(updatedGuest);
    onUpdateCheckins(checkins.map(c => (c.id === updatedGuest.id ? updatedGuest : c)));
    showToast(`Added Room Damage Fine ₹${amt.toLocaleString('en-IN')} (${desc}) to bill`, 'success');
    setCoDamageDesc('');
    setCoDamageAmount(0);
  };

  const chargeMatchesPosOrder = (ec: ExtraCharge | undefined, po: PosOrder): boolean => {
    if (!ec || !po) return false;
    const ecId = String(ec.id || '');
    const ecSrc = String((ec as any).sourceId || '');
    const desc = String(ec.description || '');
    const pid = String(po.id || '');
    const pno = String(po.orderNumber || '');
    if (pid && (ecId === `EC-POS-${pid}` || ecId === pid || ecSrc === pid)) return true;
    if ((po as any).folioChargeId && ecId === String((po as any).folioChargeId)) return true;
    if (pno) {
      if (ecId === pno || ecId === `EC-POS-${pno}` || ecSrc === pno) return true;
      const esc = pno.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`#${esc}(?![\\w-])`, 'i').test(desc)) return true;
    }
    return false;
  };

  const cancelLinkedPosOrdersForRemovedCharges = (removedCharges: ExtraCharge[]) => {
    if (!onUpdatePosOrders || !Array.isArray(removedCharges) || removedCharges.length === 0) return;
    let changed = false;
    const nextPos = posOrders.map((po) => {
      if (!removedCharges.some((ec) => chargeMatchesPosOrder(ec, po))) return po;
      changed = true;
      return {
        ...po,
        status: 'Cancelled' as any,
        kitchenStatus: 'Cancelled' as any,
        ...({ kotStatus: 'Cancelled', balanceDue: 0, voidReason: 'Removed from Room Folio', voidedAt: new Date().toISOString() } as any),
      };
    });
    if (changed) {
      onUpdatePosOrders(nextPos);
    }
  };

  const handleRemoveChargeFromConfirmGuest = (chargeId: string) => {
    if (!checkoutConfirmGuest) return;
    const removed = (checkoutConfirmGuest.extraCharges || []).find(ec => ec.id === chargeId);
    const updatedGuest: GuestCheckIn = {
      ...checkoutConfirmGuest,
      extraCharges: (checkoutConfirmGuest.extraCharges || []).filter(ec => ec.id !== chargeId)
    };
    setCheckoutConfirmGuest(updatedGuest);
    onUpdateCheckins(checkins.map(c => (c.id === updatedGuest.id ? updatedGuest : c)));
    if (removed) {
      cancelLinkedPosOrdersForRemovedCharges([removed]);
    }
  };

  return {
    ...model,
    chargeMatchesPosOrder, cancelLinkedPosOrdersForRemovedCharges, handleAddFineToConfirmGuest,
    handleRemoveChargeFromConfirmGuest,
  };
}
