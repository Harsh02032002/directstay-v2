import React from 'react';
import { showToast } from '@directstay/shared/lib/toast';
import PosDashboard from '../legacy-pos-view/PosDashboard';
import PosTableManager from '../legacy-pos-view/PosTableManager';
import PosKdsView from '../legacy-pos-view/PosKdsView';
import PosMenuCustomizerModal from '../legacy-pos-view/PosMenuCustomizerModal';
import PosCatalogManager from '../legacy-pos-view/PosCatalogManager';
import PosReportsView from '../legacy-pos-view/PosReportsView';
import FoodAdvanceBookingPanel from '../FoodAdvanceBookingPanel';
import { PosViewProvider } from './context';
import { usePosViewState } from './hooks/usePosViewState';
import { usePosViewInventoryAndCart } from './hooks/usePosViewInventoryAndCart';
import { usePosViewOrderActions } from './hooks/usePosViewOrderActions';
import type { PosViewProps } from './types';
import { PosViewHeader } from './components/PosViewHeader';
import { PosTerminalMenuPanel } from './tabs/PosTerminalMenuPanel';
import { PosTerminalCartPanel } from './tabs/PosTerminalCartPanel';
import { PosOrdersTab } from './tabs/PosOrdersTab';
import { PosQrMenuTab } from './tabs/PosQrMenuTab';
import { PosKotAndSettlementModals } from './modals/PosKotAndSettlementModals';
import { PosCatalogModals } from './modals/PosCatalogModals';

export type { ExtendedCartItem, PosViewProps } from './types';

export default function PosView(props: PosViewProps) {
  const state = usePosViewState(props);
  const invCart = usePosViewInventoryAndCart(state);
  const mergedBeforeOrders = { ...state, ...invCart };
  const orderActions = usePosViewOrderActions(mergedBeforeOrders);
  const ctx = { ...mergedBeforeOrders, ...orderActions };

  const {
    activeTab,
    setActiveTab,
    orders,
    onUpdateOrders,
    tables,
    setTables,
    items,
    onUpdateItems,
    heldOrders,
    staff,
    handleStartOrderForTable,
    setViewingKotOrder,
    onAddAuditLog,
    effectiveItems,
    effectiveCategories,
    setCategories,
    coupons,
    setCoupons,
    inventoryProducts,
    posAdvanceBookings,
    hotelName,
    onUpdatePosAdvanceBookings,
    setTableNo,
    setGuestName,
    setCustomerPhone,
    setOrderNotes,
    customizingItem,
    setCustomizingItem,
    handleCustomizedAddToCart,
  } = ctx;

  return (
    <PosViewProvider value={ctx}>
      <div className="space-y-4">
        <PosViewHeader />

        {activeTab === 'dashboard' && (
          <PosDashboard
            orders={orders}
            tables={tables}
            items={items}
            heldOrdersCount={heldOrders.length}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'tables' && (
          <PosTableManager
            tables={tables}
            onUpdateTables={setTables}
            orders={orders}
            staff={staff}
            onStartOrderForTable={handleStartOrderForTable}
          />
        )}

        {activeTab === 'kds' && (
          <PosKdsView
            orders={orders}
            onUpdateOrders={onUpdateOrders}
            onPrintKot={order => setViewingKotOrder(order)}
            onAddAuditLog={onAddAuditLog}
          />
        )}

        {activeTab === 'terminal' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <PosTerminalMenuPanel />
            <PosTerminalCartPanel />
          </div>
        )}

        <PosOrdersTab />

        {activeTab === 'catalog' && (
          <PosCatalogManager
            items={effectiveItems}
            onUpdateItems={onUpdateItems}
            categories={effectiveCategories}
            onUpdateCategories={setCategories}
            coupons={coupons}
            onUpdateCoupons={setCoupons}
            inventoryProducts={inventoryProducts}
            onAddAuditLog={onAddAuditLog}
          />
        )}

        {activeTab === 'reports' && <PosReportsView orders={orders} />}

        <PosQrMenuTab />

        {activeTab === 'advance_booking' && (
          <FoodAdvanceBookingPanel
            bookings={posAdvanceBookings}
            hotelName={hotelName}
            loggedInUser={staff[0]?.name || 'Admin'}
            availableTables={tables.map((t: any) => t.name)}
            onUpdateBookings={onUpdatePosAdvanceBookings || (() => {})}
            onCreatePosOrderFromAdvance={(adv) => {
              if (adv.tableNumber) {
                setTableNo(adv.tableNumber);
              }
              if (adv.guestOrGroupName) {
                setGuestName(adv.guestOrGroupName);
              }
              if (adv.mobile) {
                setCustomerPhone(adv.mobile);
              }
              const mealNotes = [
                `Advance Booking #${adv.bookingNumber || ''}`,
                adv.pax ? `Pax: ${adv.pax}` : '',
                adv.meals && adv.meals.length > 0 ? `Meal: ${adv.meals.join(', ')}` : '',
                adv.advanceAmount ? `Adv Paid: ₹${adv.advanceAmount}` : '',
                adv.balanceAmount ? `Bal Due: ₹${adv.balanceAmount}` : '',
                adv.specialRequest ? `Notes: ${adv.specialRequest}` : ''
              ].filter(Boolean).join(' | ');

              setOrderNotes(mealNotes);
              setActiveTab('terminal');
              showToast(`Advance booking for ${adv.guestOrGroupName} loaded into POS terminal!`, 'success');
            }}
          />
        )}

        {customizingItem && (
          <PosMenuCustomizerModal
            item={customizingItem}
            onClose={() => setCustomizingItem(null)}
            onAddToCart={handleCustomizedAddToCart}
          />
        )}

        <PosKotAndSettlementModals />
        <PosCatalogModals />
      </div>
    </PosViewProvider>
  );
}
