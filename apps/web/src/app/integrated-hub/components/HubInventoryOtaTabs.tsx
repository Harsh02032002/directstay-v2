import React from 'react';
import { Package } from 'lucide-react';
import { OtaChannelRecord } from '@directstay/shared/types/hub';
import { type PosItem, type InventoryProduct, type InventorySupplier, type InventoryPurchase } from '@directstay/shared/types/pms';
import { InventoryModule, OtaManagerModule, InventoryView } from '../lazyModules';
import { ChannelManagerGate } from '../../../features/ota/ChannelManagerGate';
import { useIntegratedHub } from '../context';

export const HubInventoryOtaTabs: React.FC = () => {
  const {
    activeTab,
    selectedHotelId,
    currentRole,
    loggedInUser,
    onAddAuditLog,
    appBookings,
    appPosItems,
    appInventoryProducts,
    appInventoryCategories,
    appInventorySuppliers,
    appInventoryPurchases,
    appInventoryStockMovements,
    appTravelAgents,
    appAgentCommissionPayments,
    onUpdatePosItems,
    onUpdateInventoryProducts,
    onUpdateInventoryCategories,
    onUpdateInventorySuppliers,
    onUpdateInventoryPurchases,
    onUpdateInventoryMovements,
    onUpdateTravelAgents,
    onUpdateAgentCommissionPayments,
    inventoryViewMode,
    setInventoryViewMode,
    inventorySubTab,
    setInventorySubTab,
    otaSubTab,
    setOtaSubTab,
    persistModuleCollectionToApi,
    bookings,
    rooms,
    assetGroups,
    posMenu,
    setPosMenu,
    inventoryItems,
    setInventoryItems,
    suppliers,
    setSuppliers,
    purchases,
    setPurchases,
    stockMovements,
    recordWarehouseStockMovement,
    otaChannels,
    setOtaChannels,
    setQuickAddOpen,
    logAudit,
    effectiveHotelProfile,
  } = useIntegratedHub();
  return (
    <>
      {activeTab === 'inventory' && (
        <div className="space-y-4">
          {/* Header Switcher: Integrated Store Hub vs Full Products & Stock Catalog */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-2xs no-print">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-700 flex items-center justify-center shrink-0">
                <Package className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <h2 className="font-serif font-bold text-slate-900 text-sm sm:text-base">
                  Hotel Inventory & Store Stock Control
                </h2>
                <p className="text-[11px] text-slate-500 font-sans">
                  Manage hotel store items, suppliers, water bottles, dynamic SKUs, and stock IN / OUT movements.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
              <button
                type="button"
                onClick={() => setInventoryViewMode('modern')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  inventoryViewMode === 'modern'
                    ? 'bg-slate-900 text-amber-400 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Store Stock Hub
              </button>
              <button
                type="button"
                onClick={() => setInventoryViewMode('catalog')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  inventoryViewMode === 'catalog'
                    ? 'bg-slate-900 text-amber-400 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Products & Stock Catalog
              </button>
            </div>
          </div>

          {inventoryViewMode === 'modern' ? (
            <InventoryModule
          activeSubTab={inventorySubTab}
          onSubTabChange={setInventorySubTab}
          items={inventoryItems}
          suppliers={suppliers}
          purchases={purchases}
          movements={stockMovements}
          onAddInventoryItem={(newItem) => {
            setInventoryItems((prev) => [...prev, newItem]);
            if (onUpdateInventoryProducts) {
              const dbProd: InventoryProduct = {
                id: newItem.id,
                hotelId: selectedHotelId,
                code: newItem.code,
                name: newItem.name,
                category: newItem.category,
                unit: newItem.unit,
                purchasePrice: newItem.purchasePrice,
                currentStock: newItem.currentStock,
                minimumStock: newItem.minStock,
                status: newItem.currentStock <= newItem.minStock ? 'Low Stock' : 'In Stock',
                lastUpdated: newItem.lastUpdated,
                ...(newItem.supplierName ? ({ supplierName: newItem.supplierName } as any) : {}),
              };
              onUpdateInventoryProducts([...appInventoryProducts, dbProd]);
            }
          }}
          onUpdateInventoryItem={(updatedItem) => {
            setInventoryItems((prev) =>
              prev.map((it) => (it.id === updatedItem.id ? updatedItem : it))
            );
            if (onUpdateInventoryProducts) {
              const existsInDb = appInventoryProducts.some((ip) => ip.id === updatedItem.id);
              const nextDbProd: InventoryProduct = {
                id: updatedItem.id,
                hotelId: selectedHotelId,
                code: updatedItem.code,
                name: updatedItem.name,
                category: updatedItem.category,
                unit: updatedItem.unit,
                purchasePrice: updatedItem.purchasePrice,
                currentStock: updatedItem.currentStock,
                minimumStock: updatedItem.minStock,
                status: updatedItem.currentStock <= updatedItem.minStock ? 'Low Stock' : 'In Stock',
                lastUpdated: updatedItem.lastUpdated,
                ...(updatedItem.supplierName ? ({ supplierName: updatedItem.supplierName } as any) : {}),
              };
              onUpdateInventoryProducts(
                existsInDb
                  ? appInventoryProducts.map((ip) => (ip.id === updatedItem.id ? nextDbProd : ip))
                  : [...appInventoryProducts, nextDbProd]
              );
            }
            // Sync name & unit inside any linked POS Recipe BOM ingredients
            const hasLinkedPosItem = posMenu.some((m) =>
              m.recipeIngredients?.some((ri) => ri.inventoryItemId === updatedItem.id)
            );
            if (hasLinkedPosItem) {
              setPosMenu((prev) =>
                prev.map((m) =>
                  m.recipeIngredients?.some((ri) => ri.inventoryItemId === updatedItem.id)
                    ? {
                        ...m,
                        recipeIngredients: m.recipeIngredients.map((ri) =>
                          ri.inventoryItemId === updatedItem.id
                            ? { ...ri, ingredientName: updatedItem.name, unit: updatedItem.unit }
                            : ri
                        ),
                      }
                    : m
                )
              );
              if (onUpdatePosItems) {
                onUpdatePosItems(
                  appPosItems.map((pi) => {
                    const recs = (pi as any).recipeIngredients as any[] | undefined;
                    if (!Array.isArray(recs) || !recs.some((ri) => ri.inventoryItemId === updatedItem.id)) {
                      return pi;
                    }
                    return {
                      ...pi,
                      recipeIngredients: recs.map((ri) =>
                        ri.inventoryItemId === updatedItem.id
                          ? { ...ri, ingredientName: updatedItem.name, unit: updatedItem.unit }
                          : ri
                      ),
                    } as PosItem;
                  })
                );
              }
            }
          }}
          onDeleteInventoryItem={(itemId) => {
            setInventoryItems((prev) => prev.filter((it) => it.id !== itemId));
            if (onUpdateInventoryProducts) {
              onUpdateInventoryProducts(appInventoryProducts.filter((ip) => ip.id !== itemId));
            }
          }}
          onAddSupplier={(newSup) => {
            setSuppliers((prev) => [newSup, ...prev]);
            if (onUpdateInventorySuppliers) {
              const dbSup: InventorySupplier = {
                id: newSup.id,
                hotelId: selectedHotelId,
                name: newSup.name,
                mobile: newSup.mobile,
                gst: newSup.gstin,
                address: newSup.city,
              };
              onUpdateInventorySuppliers([dbSup, ...appInventorySuppliers]);
            }
          }}
          onAddPurchase={(newPo) => {
            setPurchases((prev) => [newPo, ...prev]);
            if (onUpdateInventoryPurchases) {
              const dbPo: InventoryPurchase = {
                id: newPo.id,
                hotelId: selectedHotelId,
                purchaseNumber: newPo.poNumber,
                supplierId: 'sup-1',
                supplierName: newPo.supplierName,
                date: newPo.date,
                items: [
                  {
                    productId: 'prod-1',
                    productName: newPo.itemsSummary,
                    productCode: 'SKU',
                    quantity: 1,
                    unitPrice: newPo.totalAmount,
                    totalPrice: newPo.totalAmount,
                  },
                ],
                grandTotal: newPo.totalAmount,
                paymentStatus: newPo.paymentStatus,
                status: 'Completed',
              };
              onUpdateInventoryPurchases([dbPo, ...appInventoryPurchases]);
            }
          }}
          onRecordStockMovement={recordWarehouseStockMovement}
        />
          ) : (
            <InventoryView
              products={appInventoryProducts}
              onUpdateProducts={onUpdateInventoryProducts || (() => {})}
              categories={appInventoryCategories}
              onUpdateCategories={onUpdateInventoryCategories || (() => {})}
              suppliers={appInventorySuppliers}
              onUpdateSuppliers={onUpdateInventorySuppliers || (() => {})}
              purchases={appInventoryPurchases}
              onUpdatePurchases={onUpdateInventoryPurchases || (() => {})}
              stockMovements={appInventoryStockMovements}
              onUpdateStockMovements={onUpdateInventoryMovements || (() => {})}
              selectedHotelId={selectedHotelId}
              onAddAuditLog={onAddAuditLog}
            />
          )}
        </div>
      )}

      {activeTab === 'otaManager' && (
        <ChannelManagerGate currentRole={currentRole} hotelId={selectedHotelId} rooms={rooms as any}>
        <OtaManagerModule
          activeSubTab={otaSubTab}
          onSubTabChange={setOtaSubTab}
          channels={otaChannels}
          rooms={rooms}
          assetGroups={assetGroups}
          bookings={bookings}
          appBookings={appBookings}
          travelAgents={appTravelAgents}
          agentCommissionPayments={appAgentCommissionPayments}
          onUpdateTravelAgents={onUpdateTravelAgents}
          onUpdateAgentCommissionPayments={onUpdateAgentCommissionPayments}
          onAddAuditLog={onAddAuditLog}
          selectedHotelId={selectedHotelId}
          hotelName={effectiveHotelProfile.name}
          currentRole={currentRole}
          loggedInUser={loggedInUser}
          onSyncChannel={(chId) => {
            const nextChannels = otaChannels.map((c) =>
              c.id === chId ? { ...c, lastSync: new Date().toLocaleTimeString('en-IN') } : c
            );
            setOtaChannels(nextChannels);
            persistModuleCollectionToApi('otaChannels', nextChannels);
          }}
          onToggleChannelConnection={(chId) => {
            const nextChannels = otaChannels.map((c) =>
              c.id === chId
                ? {
                    ...c,
                    connected: !c.connected,
                    status: (!c.connected ? 'Healthy' : 'Disconnected') as OtaChannelRecord['status'],
                  }
                : c
            );
            setOtaChannels(nextChannels);
            persistModuleCollectionToApi('otaChannels', nextChannels);
          }}
          onSaveChannelCredentials={(chId, updates) => {
            const nextChannels = otaChannels.map((c) => (c.id === chId ? { ...c, ...updates } : c));
            setOtaChannels(nextChannels);
            persistModuleCollectionToApi('otaChannels', nextChannels);
            logAudit(
              'OTA Channel Manager',
              'OTA API Key & Webhook Saved',
              `Updated API credentials for channel ${chId} (${updates.hotelCode || ''}).`,
              'success'
            );
          }}
          onSimulateOtaBooking={() => {
            setQuickAddOpen(true);
          }}
        />
        </ChannelManagerGate>
      )}
    </>
  );
};
