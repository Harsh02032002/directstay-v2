import React from 'react';
import { DashboardView, TodayBookingsView, RoomManagementView, CalendarBookingView, ReservationView, CheckInFormView, InvoiceView, ReportsView, DailyReportView, PolicyManager, ExpenseView, CashHandoverView, StaffManagementView, GuestUserListView, SuperAdminHub, HotelOwnerView, InventoryView, PosView, FrontDeskView, HousekeepingView } from '../lazyScreens';
import { useAppShell } from '../context';
import { requestSettleNow } from '../../../features/billing/settleNowHandoff';

export const AppLegacyTabsA: React.FC = () => {
  const {
    activeHotelObj,
    activeMaxRooms,
    activePackageName,
    inventoryProducts,
    inventoryCategories,
    inventorySuppliers,
    inventoryPurchases,
    inventoryStockMovements,
    posItems,
    posOrders,
    hotels,
    packages,
    customPages,
    selectedHotelId,
    setSelectedHotelId,
    systemWebsite,
    superAdminSubTab,
    setSuperAdminSubTab,
    ownerSubTab,
    setOwnerSubTab,
    loggedInUser,
    rawRooms,
    rawBookings,
    rawInvoices,
    rawStaff,
    rawRoomVerifications,
    rawRolePermissions,
    rawPosOrders,
    frontDeskSubTab,
    setFrontDeskSubTab,
    guestUserListSubTab,
    roomSubTab,
    setRoomSubTab,
    housekeepingSubTab,
    setHousekeepingSubTab,
    posSubTab,
    setPosSubTab,
    reportsSubTab,
    setReportsSubTab,
    staffSubTab,
    setStaffSubTab,
    activeTab,
    setActiveTab,
    currentRole,
    setCurrentRole,
    selectedBookingForCheckin,
    setSelectedBookingForCheckin,
    selectedBookingForInvoice,
    setSelectedBookingForInvoice,
    handleUpdatePackages,
    handleUpdateCustomPages,
    handleUpdateInventoryProducts,
    handleUpdateInventoryCategories,
    handleUpdateInventorySuppliers,
    handleUpdateInventoryPurchases,
    handleUpdateInventoryMovements,
    handleUpdatePosItems,
    handleUpdatePosOrders,
    handleUpdateOwnerPayments,
    effectiveTenantHotelId,
    bookings,
    checkins,
    rooms,
    invoices,
    expenses,
    handovers,
    policies,
    waterBottles,
    staff,
    pettyCash,
    cashBankAccounts,
    vouchers,
    vendors,
    ownerPayments,
    reimbursements,
    auditLogs,
    deletedItems,
    laundryItems,
    laundryOrders,
    lostAndFoundItems,
    cleaningLogs,
    travelAgents,
    agentCommissionPayments,
    posAdvanceBookings,
    posCategories,
    leaveRequests,
    hotelSettings,
    handleAddHotel,
    handleDeleteHotel,
    handleUpdateRooms,
    handleUpdateBookings,
    handleUpdateCheckins,
    handleUpdateInvoices,
    handleUpdateExpenses,
    handleUpdateHandovers,
    handleUpdatePolicies,
    handleUpdateWaterBottles,
    handleCascadeDeleteGuest,
    handleUpdateStaff,
    handleUpdateGlobalHotels,
    handleUpdateSingleHotel,
    handleUpdateRolePermissions,
    handleUpdateHotelSettings,
    handleAddAuditLogDirectly,
    handleMoveToDeletedFolder,
    handleRestoreDeletedItem,
    handlePermanentDelete,
    handleAddRoomVerification,
    handleUpdateSystemWebsite,
    handleUpdateLaundryItems,
    handleUpdateLaundryOrders,
    handleUpdateLostAndFoundItems,
    handleUpdateCleaningLogs,
    handleUpdateTravelAgents,
    handleUpdateAgentCommissionPayments,
    handleUpdatePosAdvanceBookings,
    handleUpdatePosCategories,
    handleUpdateLeaveRequests,
    handleSetSelectedForCheckin,
    handleSetSelectedForInvoice,
  } = useAppShell();
    switch (activeTab) {
      case 'hotelOwnerHub':
        return (
          <HotelOwnerView
            activeSubTab={ownerSubTab}
            onSelectSubTab={setOwnerSubTab}
            hotel={activeHotelObj}
            packages={packages}
            rooms={rooms}
            bookings={bookings}
            checkins={checkins}
            invoices={invoices}
            expenses={expenses}
            posOrders={posOrders}
            inventoryPurchases={inventoryPurchases}
            pettyCash={pettyCash}
            cashBankAccounts={cashBankAccounts}
            vouchers={vouchers}
            vendors={vendors}
            reimbursements={reimbursements}
            staff={staff}
            ownerPayments={ownerPayments}
            auditLogs={auditLogs}
            onUpdateHotel={handleUpdateSingleHotel}
            onUpdateExpenses={handleUpdateExpenses}
            onUpdateOwnerPayments={handleUpdateOwnerPayments}
            onAddAuditLog={handleAddAuditLogDirectly}
            onNavigateToProfile={() => setActiveTab('profile')}
          />
        );
      case 'pos':
        return (
          <PosView
            items={posItems}
            onUpdateItems={handleUpdatePosItems}
            orders={posOrders}
            onUpdateOrders={handleUpdatePosOrders}
            rooms={rooms}
            bookings={bookings}
            checkins={checkins}
            onUpdateCheckins={handleUpdateCheckins}
            inventoryProducts={inventoryProducts}
            onUpdateInventoryProducts={handleUpdateInventoryProducts}
            inventoryStockMovements={inventoryStockMovements}
            onUpdateInventoryMovements={handleUpdateInventoryMovements}
            posAdvanceBookings={posAdvanceBookings}
            onUpdatePosAdvanceBookings={handleUpdatePosAdvanceBookings}
            categories={posCategories}
            onUpdateCategories={handleUpdatePosCategories}
            selectedHotelId={effectiveTenantHotelId}
            hotelName={activeHotelObj?.name || hotelSettings.name}
            currentSubTab={posSubTab}
            onSelectSubTab={setPosSubTab}
            staff={staff}
            auditLogs={auditLogs}
            onAddAuditLog={handleAddAuditLogDirectly}
          />
        );
      case 'inventory':
        return (
          <InventoryView
            products={inventoryProducts}
            onUpdateProducts={handleUpdateInventoryProducts}
            categories={inventoryCategories}
            onUpdateCategories={handleUpdateInventoryCategories}
            suppliers={inventorySuppliers}
            onUpdateSuppliers={handleUpdateInventorySuppliers}
            purchases={inventoryPurchases}
            onUpdatePurchases={handleUpdateInventoryPurchases}
            stockMovements={inventoryStockMovements}
            onUpdateStockMovements={handleUpdateInventoryMovements}
            selectedHotelId={selectedHotelId}
            onAddAuditLog={handleAddAuditLogDirectly}
          />
        );
      case 'superAdminHub':
        return (
          <SuperAdminHub
            hotels={hotels}
            packages={packages}
            onUpdatePackages={handleUpdatePackages}
            customPages={customPages}
            onUpdateCustomPages={handleUpdateCustomPages}
            activeSubTab={superAdminSubTab}
            onSubTabChange={setSuperAdminSubTab}
            rawRooms={rawRooms}
            rawBookings={rawBookings}
            rawInvoices={rawInvoices}
            rawStaff={rawStaff}
            selectedHotelId={selectedHotelId}
            onSelectHotel={setSelectedHotelId}
            onAddHotel={handleAddHotel}
            onDeleteHotel={handleDeleteHotel}
            setCurrentRole={setCurrentRole}
            setActiveTab={setActiveTab}
            systemWebsite={systemWebsite}
            onUpdateSystemWebsite={handleUpdateSystemWebsite}
            onUpdateHotels={handleUpdateGlobalHotels}
          />
        );
      case 'frontDesk':
        return (
          <FrontDeskView
            currentSubTab={frontDeskSubTab}
            onSelectSubTab={(sub) => {
              setFrontDeskSubTab(sub);
            }}
            rooms={rooms}
            bookings={bookings}
            checkins={checkins}
            invoices={invoices}
            expenses={expenses}
            staff={staff}
            policies={policies}
            waterBottles={waterBottles}
            posOrders={posOrders}
            onUpdatePosOrders={handleUpdatePosOrders}
            posItems={posItems}
            inventoryProducts={inventoryProducts}
            onUpdateInventoryProducts={handleUpdateInventoryProducts}
            inventoryStockMovements={inventoryStockMovements}
            onUpdateInventoryMovements={handleUpdateInventoryMovements}
            selectedHotelId={selectedHotelId}
            auditLogs={auditLogs}
            deletedItems={deletedItems}
            onMoveToDeletedFolder={handleMoveToDeletedFolder}
            onRestoreDeletedItem={handleRestoreDeletedItem}
            onPermanentDelete={handlePermanentDelete}
            roomVerifications={rawRoomVerifications.filter(rv => rv.hotelId === selectedHotelId)}
            hotelSettings={hotelSettings}
            currentRole={currentRole}
            loggedInUser={loggedInUser}
            selectedBookingForCheckin={selectedBookingForCheckin}
            setSelectedBookingForCheckin={setSelectedBookingForCheckin}
            selectedBookingForInvoice={selectedBookingForInvoice}
            setSelectedBookingForInvoice={setSelectedBookingForInvoice}
            onUpdateRooms={handleUpdateRooms}
            onUpdateBookings={handleUpdateBookings}
            onUpdateCheckins={handleUpdateCheckins}
            onUpdateInvoices={handleUpdateInvoices}
            onUpdatePolicies={handleUpdatePolicies}
            onUpdateHotelSettings={handleUpdateHotelSettings}
            onAddAuditLog={handleAddAuditLogDirectly}
            onAddRoomVerification={handleAddRoomVerification}
            onUpdateWaterBottles={handleUpdateWaterBottles}
            travelAgents={travelAgents}
            agentCommissionPayments={agentCommissionPayments}
            onUpdateTravelAgents={handleUpdateTravelAgents}
            onUpdateAgentCommissionPayments={handleUpdateAgentCommissionPayments}
            lostAndFoundItems={lostAndFoundItems}
            onUpdateLostAndFoundItems={handleUpdateLostAndFoundItems}
            onCascadeDeleteGuest={handleCascadeDeleteGuest}
            onSettleNow={(ids) => {
              requestSettleNow(ids, 'inhouse');
              setReportsSubTab('pending_dues');
              setActiveTab('reports');
            }}
          />
        );
      case 'dashboard':
        return (
          <DashboardView
            rooms={rooms}
            bookings={bookings}
            checkins={checkins}
            onUpdateCheckins={handleUpdateCheckins}
            invoices={invoices}
            expenses={expenses}
            staff={staff}
            currentRole={currentRole}
            setActiveTab={setActiveTab}
            setSelectedBookingForCheckin={handleSetSelectedForCheckin}
            setSelectedBookingForInvoice={handleSetSelectedForInvoice}
            waterBottles={waterBottles}
            onUpdateWaterBottles={handleUpdateWaterBottles}
            inventoryProducts={inventoryProducts}
            onUpdateInventoryProducts={handleUpdateInventoryProducts}
            inventoryStockMovements={inventoryStockMovements}
            onUpdateInventoryMovements={handleUpdateInventoryMovements}
            selectedHotelId={selectedHotelId}
            hotelName={hotels.find(h => h.id === selectedHotelId)?.name || hotelSettings?.name}
            onUpdateRooms={handleUpdateRooms}
            onAddAuditLog={handleAddAuditLogDirectly}
          />
        );
      case 'todayBookings':
        return (
          <TodayBookingsView
            rooms={rooms}
            bookings={bookings}
            checkins={checkins}
            staff={staff}
            invoices={invoices}
            posOrders={posOrders}
            waterBottles={waterBottles}
            hotelSettings={hotelSettings}
            onCheckIn={handleSetSelectedForCheckin}
            onCheckOut={handleSetSelectedForInvoice}
            onUpdateBookings={handleUpdateBookings}
            onUpdateCheckins={handleUpdateCheckins}
            onUpdateRooms={handleUpdateRooms}
            onUpdateInvoices={handleUpdateInvoices}
            onAddAuditLog={handleAddAuditLogDirectly}
          />
        );
      case 'rooms':
        return (
          <RoomManagementView
            rooms={rooms}
            currentRole={currentRole}
            activeSubTab={roomSubTab}
            onSubTabChange={setRoomSubTab}
            onUpdateRooms={handleUpdateRooms}
            maxRoomsLimit={activeMaxRooms}
            packageName={activePackageName}
            bookings={bookings}
            onUpdateBookings={handleUpdateBookings}
            hotelSettings={hotelSettings}
            onUpdateHotelSettings={handleUpdateHotelSettings}
            auditLogs={auditLogs}
            onAddAuditLog={handleAddAuditLogDirectly}
          />
        );
      case 'housekeeping':
        return (
          <HousekeepingView
            rooms={rooms}
            onUpdateRooms={handleUpdateRooms}
            staff={staff}
            bookings={bookings}
            checkins={checkins}
            onUpdateCheckins={handleUpdateCheckins}
            inventoryProducts={inventoryProducts}
            onUpdateInventoryProducts={handleUpdateInventoryProducts}
            inventoryStockMovements={inventoryStockMovements}
            onUpdateInventoryMovements={handleUpdateInventoryMovements}
            selectedHotelId={selectedHotelId}
            hotelSettings={hotelSettings}
            onUpdateHotelSettings={handleUpdateHotelSettings}
            laundryItems={laundryItems}
            onUpdateLaundryItems={handleUpdateLaundryItems}
            laundryOrders={laundryOrders}
            onUpdateLaundryOrders={handleUpdateLaundryOrders}
            lostAndFoundItems={lostAndFoundItems}
            onUpdateLostAndFoundItems={handleUpdateLostAndFoundItems}
            cleaningLogs={cleaningLogs}
            onUpdateCleaningLogs={handleUpdateCleaningLogs}
            auditLogs={auditLogs}
            onAddAuditLog={handleAddAuditLogDirectly}
            currentRole={currentRole}
            loggedInUser={loggedInUser}
            subTab={housekeepingSubTab}
            onSelectSubTab={setHousekeepingSubTab}
          />
        );
      case 'calendar':
        return (
          <CalendarBookingView
            rooms={rooms}
            bookings={bookings}
            checkins={checkins}
            hotelSettings={hotelSettings}
            setActiveTab={setActiveTab}
            setFrontDeskSubTab={setFrontDeskSubTab}
            onUpdateBookings={handleUpdateBookings}
            onUpdateCheckins={handleUpdateCheckins}
            onUpdateRooms={handleUpdateRooms}
            onAddAuditLog={handleAddAuditLogDirectly}
            allowBackDatedCheckIn={Boolean(hotelSettings?.allowBackDatedCheckIn)}
          />
        );
      case 'bookings':
        return (
          <ReservationView
            waterBottles={waterBottles}
            onUpdateWaterBottles={handleUpdateWaterBottles}
            bookings={bookings}
            rooms={rooms}
            checkins={checkins}
            onUpdateCheckins={handleUpdateCheckins}
            posOrders={posOrders}
            loggedInUser={loggedInUser}
            currentRole={currentRole}
            onUpdateBookings={handleUpdateBookings}
            onUpdateRooms={handleUpdateRooms}
            onCheckIn={handleSetSelectedForCheckin}
            onCheckOut={handleSetSelectedForInvoice}
            onOpenCalendar={() => setActiveTab('calendar')}
            hotelSettings={hotelSettings}
            invoices={invoices}
            onUpdateInvoices={handleUpdateInvoices}
            onAddAuditLog={handleAddAuditLogDirectly}
            onMoveToDeletedFolder={handleMoveToDeletedFolder}
            travelAgents={travelAgents}
            onUpdateTravelAgents={handleUpdateTravelAgents}
            onCascadeDeleteGuest={handleCascadeDeleteGuest}
          />
        );
      case 'checkin':
        return (
          <CheckInFormView
            waterBottles={waterBottles}
            bookings={bookings}
            rooms={rooms}
            checkins={checkins}
            selectedBooking={selectedBookingForCheckin}
            setSelectedBooking={setSelectedBookingForCheckin}
            onUpdateBookings={handleUpdateBookings}
            onUpdateRooms={handleUpdateRooms}
            onUpdateCheckins={handleUpdateCheckins}
            invoices={invoices}
            onUpdateInvoices={handleUpdateInvoices}
            currentRole={currentRole}
            staff={staff}
            onAddAuditLog={handleAddAuditLogDirectly}
            hotelSettings={hotelSettings}
            onUpdateHotelSettings={handleUpdateHotelSettings}
            loggedInUser={loggedInUser}
            travelAgents={travelAgents}
            onUpdateTravelAgents={handleUpdateTravelAgents}
          />
        );
      case 'invoice':
        return (
          <InvoiceView
            invoices={invoices}
            bookings={bookings}
            checkins={checkins}
            rooms={rooms}
            posOrders={rawPosOrders.filter(p => (p.hotelId || 'hotel-1') === effectiveTenantHotelId)}
            currentRole={currentRole}
            hotelSettings={hotelSettings}
            onUpdateHotelSettings={handleUpdateHotelSettings}
            selectedBookingForInvoice={selectedBookingForInvoice}
            setSelectedBookingForInvoice={setSelectedBookingForInvoice}
            onUpdateInvoices={handleUpdateInvoices}
            onUpdateCheckins={handleUpdateCheckins}
            onUpdateRooms={handleUpdateRooms}
            onUpdateBookings={handleUpdateBookings}
            onAddAuditLog={handleAddAuditLogDirectly}
          />
        );
      case 'reports':
        return (
          <ReportsView
            rooms={rooms}
            bookings={bookings}
            checkins={checkins}
            invoices={invoices}
            expenses={expenses}
            waterBottles={waterBottles}
            hotelSettings={hotelSettings}
            posOrders={posOrders}
            posItems={posItems}
            handovers={handovers}
            staff={staff}
            currentSubTab={reportsSubTab}
            onSelectSubTab={setReportsSubTab}
            onUpdateHotelSettings={handleUpdateHotelSettings}
            onUpdateInvoices={handleUpdateInvoices}
            onUpdateBookings={handleUpdateBookings}
            onAddAuditLog={handleAddAuditLogDirectly}
          />
        );
      case 'dailyReport':
        return (
          <DailyReportView
            rooms={rooms}
            bookings={bookings}
            checkins={checkins}
            invoices={invoices}
            expenses={expenses}
            staff={staff}
            hotelSettings={hotelSettings}
          />
        );
      case 'policies':
        return (
          <PolicyManager
            policies={policies}
            currentRole={currentRole}
            hotelSettings={hotelSettings}
            onUpdateHotelSettings={handleUpdateHotelSettings}
            onUpdatePolicies={handleUpdatePolicies}
            onAddAuditLog={handleAddAuditLogDirectly}
          />
        );
      case 'expenses':
        return (
          <ExpenseView
            expenses={expenses}
            currentRole={currentRole}
            onUpdateExpenses={handleUpdateExpenses}
            onAddAuditLog={handleAddAuditLogDirectly}
          />
        );
      case 'handover':
        return (
          <CashHandoverView
            handovers={handovers}
            currentRole={currentRole}
            onUpdateHandovers={handleUpdateHandovers}
            onAddAuditLog={handleAddAuditLogDirectly}
          />
        );
      case 'staff':
        return (
          <StaffManagementView
            staff={staff}
            currentRole={currentRole}
            loggedInUser={loggedInUser}
            hotelId={effectiveTenantHotelId}
            hotelName={hotelSettings.name}
            rolePermissions={rawRolePermissions.filter(rp => !rp.hotelId || rp.hotelId === effectiveTenantHotelId)}
            leaveRequests={leaveRequests}
            activeSubTab={staffSubTab}
            onSelectSubTab={setStaffSubTab}
            onUpdateStaff={handleUpdateStaff}
            onUpdateRolePermissions={handleUpdateRolePermissions}
            onUpdateLeaveRequests={handleUpdateLeaveRequests}
            onUpdateAuditLogs={handleAddAuditLogDirectly}
            checkins={checkins}
            bookings={bookings}
            rooms={rooms}
            invoices={rawInvoices.filter(i => !i.hotelId || i.hotelId === effectiveTenantHotelId)}
            attendanceMode={hotelSettings.attendanceMode === 'simple' ? 'simple' : 'punch'}
            salaryRule={hotelSettings.salaryRule === 'weekly-off-bonus' ? 'weekly-off-bonus' : 'paid-leaves'}
          />
        );
      case 'userList':
        return (
          <GuestUserListView
            checkins={checkins}
            bookings={bookings}
            rooms={rooms}
            invoices={rawInvoices.filter(i => !i.hotelId || i.hotelId === effectiveTenantHotelId)}
            hotelId={selectedHotelId || effectiveTenantHotelId}
            hotelName={hotelSettings.name}
            initialSubTab={guestUserListSubTab}
            onNavigateToCheckIn={(_prefill) => {
              setActiveTab('frontDesk');
              setFrontDeskSubTab('checkin');
            }}
            onNavigateToBooking={(_prefill) => {
              setActiveTab('frontDesk');
              setFrontDeskSubTab('reservations');
            }}
          />
        );
      default:
        return null;
    }
};
