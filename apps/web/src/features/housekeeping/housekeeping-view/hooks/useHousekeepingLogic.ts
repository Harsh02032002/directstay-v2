import { useMemo } from 'react';
import { showToast } from '@directstay/shared/lib/toast';
import { PREFERRED_CATEGORY_ORDER, normalizeCategory } from '../shared';

export function useHousekeepingLogic(ctx: any): any {
  const {
    rooms,
    hotelSettings,
    onUpdateHotelSettings,
    onAddAuditLog,
    loggedInUser,
    roomFilter,
    searchTerm,
    autoMarkDirtyOnCheckout,
    requireInspectionToClean,
    getRoomHkStatus,
  } = ctx;
  // --- SETTINGS HANDLER ---
  const handleSaveSettings = () => {
    if (onUpdateHotelSettings && hotelSettings) {
      onUpdateHotelSettings({
        ...hotelSettings,
        autoMarkDirtyOnCheckout,
        requireInspectionToClean
      });
    }
    showToast('Housekeeping workflow settings saved successfully.', 'success');
    onAddAuditLog('Housekeeping Settings', `Updated workflow automation rules by ${loggedInUser}.`);
  };

  // Filter rooms for cleaning view
  const filteredRooms = rooms.filter(room => {
    const roomLabel = `${room.number} ${room.category || room.type || ''}`.toLowerCase();
    const matchesSearch = roomLabel.includes(searchTerm.toLowerCase());
    if (!matchesSearch) return false;
    if (roomFilter === 'ALL') return true;
    return getRoomHkStatus(room) === roomFilter;
  });

  const hkCategories = useMemo(() => {
    const unique = Array.from(
      new Set<string>(filteredRooms.map((r: any) => normalizeCategory(r.category || r.type)).filter(Boolean))
    );

    return unique.sort((a, b) => {
      const idxA = PREFERRED_CATEGORY_ORDER.indexOf(a);
      const idxB = PREFERRED_CATEGORY_ORDER.indexOf(b);

      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [filteredRooms]);

  return {
    handleSaveSettings,
    filteredRooms,
    hkCategories,
  };
}
