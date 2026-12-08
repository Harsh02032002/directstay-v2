import React, { useMemo, useState } from 'react';

export function useOtaManagerData(ctx: any): any {
  const {
    rooms,
    assetGroups,
    bookings,
    selectedHotelId,
    onSyncChannel,
    remoteState,
    setBanner,
    getAuthHeaders,
    fetchOtaState,
    activeChannels,
    setIsRateModalOpen,
    rateChannelId,
    ratePmsCat,
    rateBasePrice,
    rateWeekdayPrice,
    rateWeekendPrice,
    rateExtraAdult,
    rateExtraChild,
    rateMinStay,
    rateMaxStay,
    rateStopSell,
    setIsBulkRateModalOpen,
    bulkChannels,
    bulkPmsCat,
    bulkStartDate,
    bulkEndDate,
    bulkMarkup,
    bulkMinStay,
    pushType,
    pushChannelId,
    setIsPushing,
    setPushResultLog,
    simEventType,
    simChannel,
    simBookingId,
    setSimBookingId,
    simGuestName,
    simMobile,
    simCategory,
    simCheckIn,
    simCheckOut,
    simGuestsCount,
    simAmount,
    simCancelReason,
    setIsSubmittingWebhook,
    setIsSettlementModalOpen,
    settleChannelId,
    settleRef,
    setSettleRef,
    settleGross,
    settleCommission,
    settleTds,
    settleNet,
    settleDate,
    settleNotes,
  } = ctx;
  // Save Rate Rule
  const handleSaveRateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ratePmsCat) {
      setBanner({ type: 'error', message: 'Please select a PMS Room Category.' });
      return;
    }
    try {
      const res = await fetch('/api/ota/rates', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          hotelId: selectedHotelId,
          channelId: rateChannelId,
          pmsCategoryName: ratePmsCat,
          basePrice: rateBasePrice,
          weekdayPrice: rateWeekdayPrice,
          weekendPrice: rateWeekendPrice,
          extraAdultPrice: rateExtraAdult,
          extraChildPrice: rateExtraChild,
          minStay: rateMinStay,
          maxStay: rateMaxStay,
          stopSell: rateStopSell,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setBanner({
          type: 'success',
          message: `Saved OTA rate rule for ${ratePmsCat} (Base: ₹${rateBasePrice.toLocaleString('en-IN')}).`,
        });
        setIsRateModalOpen(false);
        await fetchOtaState();
      } else {
        setBanner({ type: 'error', message: data.error || 'Failed to save rate rule.' });
      }
    } catch {
      setBanner({ type: 'error', message: 'Network error saving rate rule.' });
    }
  };

  // Save Bulk Seasonal Rates
  const handleSaveBulkRates = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkPmsCat || bulkChannels.length === 0) {
      setBanner({ type: 'error', message: 'Select at least one OTA channel and a PMS category.' });
      return;
    }
    const base = assetGroups.find((g) => g.name === bulkPmsCat)?.basePrice || 2500;
    const calculatedPrice = Math.round(base * (1 + bulkMarkup / 100));
    try {
      const res = await fetch('/api/ota/rates/bulk', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          hotelId: selectedHotelId,
          channelIds: bulkChannels,
          pmsCategoryName: bulkPmsCat,
          label: `Seasonal Peak (+${bulkMarkup}%)`,
          startDate: bulkStartDate,
          endDate: bulkEndDate,
          price: calculatedPrice,
          minStayNights: bulkMinStay,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setBanner({
          type: 'success',
          message: `Applied ${bulkMarkup}% seasonal rate (₹${calculatedPrice.toLocaleString('en-IN')}) across ${data.updatedChannelsCount || bulkChannels.length} channel(s).`,
        });
        setIsBulkRateModalOpen(false);
        await fetchOtaState();
      } else {
        setBanner({ type: 'error', message: data.error || 'Bulk rate update failed.' });
      }
    } catch {
      setBanner({ type: 'error', message: 'Network error during bulk rate push.' });
    }
  };

  // Execute 2-Way Rate & Inventory Push
  const handleExecutePush = async () => {
    setIsPushing(true);
    setPushResultLog(null);
    try {
      const res = await fetch('/api/ota/push', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          hotelId: selectedHotelId,
          channelId: pushChannelId === 'all' ? undefined : pushChannelId,
          pushType,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setBanner({
          type: 'success',
          message: `Push executed successfully! ${data.results?.length || 0} channels synchronized.`,
        });
        setPushResultLog(data.results || []);
        if (onSyncChannel && pushChannelId !== 'all') {
          onSyncChannel(pushChannelId);
        }
        await fetchOtaState();
      } else {
        setBanner({ type: 'error', message: data.error || 'OTA Push failed.' });
      }
    } catch {
      setBanner({ type: 'error', message: 'Network error executing OTA push.' });
    } finally {
      setIsPushing(false);
    }
  };

  // Trigger Real Inbound Webhook (New Booking, Modification, Cancellation)
  const handleTriggerWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingWebhook(true);
    try {
      const res = await fetch(`/api/webhooks/ota/${simChannel.toLowerCase()}`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          hotelId: selectedHotelId,
          eventType: simEventType,
          otaBookingId: simBookingId,
          guestName: simGuestName,
          mobile: simMobile,
          roomCategory: simCategory,
          checkInDate: simCheckIn,
          checkOutDate: simCheckOut,
          numGuests: simGuestsCount,
          bookingAmount: simAmount,
          paymentStatus: 'Paid',
          cancellationReason: simCancelReason,
          authorizeRefund: true,
          refundAmount: simEventType === 'BOOKING_CANCELLED' ? simAmount : 0,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setBanner({
          type: 'success',
          message: `Webhook "${simEventType}" processed! ${data.message || 'PMS reservation updated.'}`,
        });
        if (simEventType === 'BOOKING_NEW') {
          setSimBookingId(`OTA-${simChannel}-${Math.floor(100000 + Math.random() * 900000)}`);
        }
        await fetchOtaState();
      } else {
        setBanner({ type: 'error', message: data.error || 'Webhook execution failed.' });
      }
    } catch {
      setBanner({ type: 'error', message: 'Failed to dispatch webhook payload.' });
    } finally {
      setIsSubmittingWebhook(false);
    }
  };

  // Record OTA Settlement Payout
  const handleSaveSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    const ch = activeChannels.find((c) => c.id === settleChannelId);
    if (!settleChannelId || !settleRef || !settleNet) {
      setBanner({ type: 'error', message: 'Please fill Channel, UTR Ref, and Net Amount.' });
      return;
    }
    try {
      const res = await fetch('/api/ota/settlements', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          hotelId: selectedHotelId,
          channelId: settleChannelId,
          channelName: ch?.name || 'OTA',
          settlementRef: settleRef,
          payoutDate: settleDate,
          grossBookingValue: settleGross,
          commissionDeducted: settleCommission,
          tdsOrTaxDeducted: settleTds,
          netSettledAmount: settleNet,
          notes: settleNotes,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setBanner({
          type: 'success',
          message: `Settlement UTR "${settleRef}" recorded for ₹${settleNet.toLocaleString('en-IN')}.`,
        });
        setIsSettlementModalOpen(false);
        setSettleRef('');
        await fetchOtaState();
      } else {
        setBanner({ type: 'error', message: data.error || 'Failed to record settlement.' });
      }
    } catch {
      setBanner({ type: 'error', message: 'Network error saving settlement.' });
    }
  };

  const [updatingStopSellKey, setUpdatingStopSellKey] = useState<string | null>(null);

  // Persist real per-date or 7-day Stop Sell allocation to /api/ota/inventory/allocation
  const handleToggleInventoryStopSell = async (
    categoryName: string,
    dates: string[],
    nextStopSell: boolean,
    allocatedRooms = 0
  ) => {
    const key = dates.length === 1 ? `${categoryName}:${dates[0]}` : `${categoryName}:ALL`;
    setUpdatingStopSellKey(key);
    try {
      for (const dt of dates) {
        const res = await fetch('/api/ota/inventory/allocation', {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify({
            hotelId: selectedHotelId,
            pmsCategoryName: categoryName,
            channelId: 'ALL',
            channelName: 'All Connected OTAs',
            date: dt,
            allocatedRooms: nextStopSell ? 0 : Math.max(0, allocatedRooms),
            stopSell: nextStopSell,
          }),
        });
        const data = await res.json();
        if (!data.success) {
          throw new Error(data.error || `Failed updating stop sell for ${categoryName} on ${dt}`);
        }
      }
      setBanner({
        type: nextStopSell ? 'info' : 'success',
        message: `${nextStopSell ? 'Stop Sell ENABLED' : 'Sales REOPENED'} for "${categoryName}" (${dates.length === 1 ? dates[0] : `${dates[0]} → ${dates[dates.length - 1]}`}).`,
      });
      await fetchOtaState();
    } catch (err: any) {
      setBanner({
        type: 'error',
        message: err?.message || 'Network error updating stop-sell allocation.',
      });
    } finally {
      setUpdatingStopSellKey(null);
    }
  };

  // Retry Failed Sync Log
  const handleRetryLog = async (logId: string) => {
    try {
      const res = await fetch(`/api/ota/logs/${logId}/retry`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ hotelId: selectedHotelId }),
      });
      const data = await res.json();
      if (data.success) {
        setBanner({ type: 'success', message: `Retry complete: ${data.message}` });
        await fetchOtaState();
      } else {
        setBanner({ type: 'error', message: data.error || 'Retry attempt failed.' });
      }
    } catch {
      setBanner({ type: 'error', message: 'Network error executing retry.' });
    }
  };

  // ==========================================
  // KPI CALCULATIONS (Using Live Database Data)
  // ==========================================
  const otaBookings = useMemo(() => {
    return bookings.filter(
      (b) =>
        b.source &&
        b.source !== 'WALK-IN' &&
        b.source !== 'Direct' &&
        b.source !== 'Front Desk'
    );
  }, [bookings]);

  const totalOtaGmv = useMemo(() => {
    return otaBookings
      .filter((b) => b.status !== 'Cancelled')
      .reduce((sum, b) => sum + (Number(b.totalPayable) || 0), 0);
  }, [otaBookings]);

  const totalOtaCommission = useMemo(() => {
    return otaBookings
      .filter((b) => b.status !== 'Cancelled')
      .reduce((sum, b) => {
        const commRate = b.otaCommissionPercent || 15;
        return sum + ((Number(b.totalPayable) || 0) * commRate) / 100;
      }, 0);
  }, [otaBookings]);

  const totalSettlementsReceived = useMemo(() => {
    return (remoteState.settlements || []).reduce(
      (sum, s) => sum + (Number(s.netSettledAmount) || 0),
      0
    );
  }, [remoteState.settlements]);

  const estimatedNetReceivable = Math.max(
    0,
    totalOtaGmv - totalOtaCommission - totalSettlementsReceived
  );

  const totalCancelledGmv = useMemo(() => {
    return otaBookings
      .filter((b) => b.status === 'Cancelled')
      .reduce((sum, b) => sum + (Number(b.totalPayable) || 0), 0);
  }, [otaBookings]);

  // Inventory Centralized KPIs (prefer authoritative backend inventoryMatrix summary)
  const matrixSummary = remoteState.inventoryMatrix?.summary;
  const totalPhysicalRooms = matrixSummary?.totalRooms ?? rooms.length;
  const availableRoomsCount =
    matrixSummary?.availableRooms ?? rooms.filter((r) => r.status === 'Available' && r.isLive).length;
  const bookedRoomsCount =
    matrixSummary?.bookedRooms ??
    rooms.filter((r) => r.status === 'Occupied' || r.status === 'Booked' || r.status === 'Reserved').length;
  const maintenanceRoomsCount =
    matrixSummary?.maintenanceRooms ??
    rooms.filter((r) => r.status === 'Maintenance' || r.status === 'Under Maintenance' || r.status === 'Out of Service').length;
  const blockedRoomsCount =
    matrixSummary?.blockedRooms ?? rooms.filter((r) => (r as any).blockedReason || r.status === 'Blocked').length;

  return {
    handleSaveRateRule,
    handleSaveBulkRates,
    handleExecutePush,
    handleTriggerWebhook,
    handleSaveSettlement,
    handleRetryLog,
    handleToggleInventoryStopSell,
    updatingStopSellKey,
    otaBookings,
    totalOtaGmv,
    totalOtaCommission,
    totalSettlementsReceived,
    estimatedNetReceivable,
    totalCancelledGmv,
    totalPhysicalRooms,
    availableRoomsCount,
    bookedRoomsCount,
    maintenanceRoomsCount,
    blockedRoomsCount,
  };
}
