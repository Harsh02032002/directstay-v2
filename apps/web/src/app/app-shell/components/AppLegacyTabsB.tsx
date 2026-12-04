import React from 'react';
import { resolveNotificationActionLink, filterNotificationsForRoleAndHotel } from '../../../features/notifications/NotificationBellAndDrawer';
import { RefreshCw, AlertTriangle, Bell, CheckCheck, Clock, ExternalLink, X } from 'lucide-react';
import { AuditLogsView, OtaManagerView, ProfileSettingsView, FinanceView } from '../lazyScreens';
import { useAppShell } from '../context';

export const AppLegacyTabsB: React.FC = () => {
  const {
    inventorySuppliers,
    inventoryPurchases,
    posOrders,
    hotels,
    packages,
    selectedHotelId,
    setSelectedHotelId,
    systemWebsite,
    rawNotifications,
    notificationPageFilter,
    setNotificationPageFilter,
    loggedInUser,
    rawStaff,
    rawAuditLogs,
    financeSubTab,
    setFinanceSubTab,
    profileSection,
    setProfileSection,
    activeTab,
    currentRole,
    isLoadingNotifications,
    notificationError,
    notificationTypeFilter,
    setNotificationTypeFilter,
    notificationPage,
    setNotificationPage,
    selectedNotificationId,
    setSelectedNotificationId,
    refreshNotificationsFromServer,
    handleMarkNotificationAsRead,
    handleMarkAllNotificationsAsRead,
    handleUpdateInventoryPurchases,
    handleUpdatePettyCash,
    handleUpdateCashBankAccounts,
    handleUpdateVouchers,
    handleUpdateVendors,
    handleUpdateOwnerPayments,
    handleUpdateReimbursements,
    handleUpdateDailyClosings,
    bookings,
    checkins,
    rooms,
    invoices,
    expenses,
    pettyCash,
    cashBankAccounts,
    vouchers,
    vendors,
    ownerPayments,
    reimbursements,
    dailyClosings,
    auditLogs,
    hotelSettings,
    handleUpdateRooms,
    handleUpdateBookings,
    handleUpdateInvoices,
    handleUpdateExpenses,
    handleUpdateGlobalHotels,
    handleUpdateGlobalStaff,
    handleAddAuditLogDirectly,
    handleNavigateNotificationLink,
  } = useAppShell();
    switch (activeTab) {
      case 'auditLogs':
        return (
          <AuditLogsView
            auditLogs={currentRole === 'SuperAdmin' ? rawAuditLogs : auditLogs}
            hotelName={currentRole === 'SuperAdmin' ? 'All SaaS Properties' : hotelSettings.name}
          />
        );
      case 'otaManager':
        return (
          <OtaManagerView
            bookings={bookings}
            rooms={rooms}
            currentRole={currentRole}
            selectedHotelId={selectedHotelId}
            onUpdateBookings={handleUpdateBookings}
            onUpdateRooms={handleUpdateRooms}
            onAddAuditLog={handleAddAuditLogDirectly}
          />
        );
      case 'finance':
        return (
          <FinanceView
            hotelId={selectedHotelId}
            currentSubTab={financeSubTab}
            onSelectSubTab={setFinanceSubTab}
            bookings={bookings}
            checkins={checkins}
            invoices={invoices}
            expenses={expenses}
            posOrders={posOrders}
            pettyCash={pettyCash}
            cashBankAccounts={cashBankAccounts}
            vouchers={vouchers}
            vendors={vendors}
            ownerPayments={ownerPayments}
            reimbursements={reimbursements}
            dailyClosings={dailyClosings}
            inventoryPurchases={inventoryPurchases}
            inventorySuppliers={inventorySuppliers}
            auditLogs={auditLogs}
            hotelSettings={hotelSettings}
            currentRole={currentRole}
            onUpdatePettyCash={handleUpdatePettyCash}
            onUpdateCashBankAccounts={handleUpdateCashBankAccounts}
            onUpdateVouchers={handleUpdateVouchers}
            onUpdateVendors={handleUpdateVendors}
            onUpdateOwnerPayments={handleUpdateOwnerPayments}
            onUpdateReimbursements={handleUpdateReimbursements}
            onUpdateDailyClosings={handleUpdateDailyClosings}
            onUpdateExpenses={handleUpdateExpenses}
            onUpdateInvoices={handleUpdateInvoices}
            onUpdateInventoryPurchases={handleUpdateInventoryPurchases}
            onAddAuditLog={handleAddAuditLogDirectly}
          />
        );
      case 'notifications': {
        const visibleRoleNotifications = filterNotificationsForRoleAndHotel(
          rawNotifications,
          currentRole,
          selectedHotelId
        );
        const unreadCount = visibleRoleNotifications.filter(n => !n.isRead).length;
        const statusFiltered = notificationPageFilter === 'unread'
          ? visibleRoleNotifications.filter(n => !n.isRead)
          : visibleRoleNotifications;
        const typeFiltered = notificationTypeFilter === 'all'
          ? statusFiltered
          : statusFiltered.filter(n => n.type === notificationTypeFilter);

        const pageSize = 10;
        const totalPages = Math.max(1, Math.ceil(typeFiltered.length / pageSize));
        const safePage = Math.min(notificationPage, totalPages);
        const paginatedList = typeFiltered.slice((safePage - 1) * pageSize, safePage * pageSize);
        const selectedNotification = visibleRoleNotifications.find(n => n.id === selectedNotificationId) || null;
        const selectedTargetLink = selectedNotification
          ? resolveNotificationActionLink(selectedNotification, currentRole)
          : undefined;

        return (
          <div className="space-y-6">
            <div className="bg-luxury-brown-950 text-white rounded-3xl p-6 md:p-8 border border-luxury-gold-500/20 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-luxury-gold-400 text-xs font-mono uppercase tracking-widest font-bold">
                  <Bell className="w-4 h-4" />
                  <span>{currentRole === 'SuperAdmin' ? 'SaaS Platform Notification Center' : `${hotelSettings.name} • ${currentRole} Alerts`}</span>
                </div>
                <h2 className="text-2xl md:text-3xl font-serif font-bold text-luxury-beige-50">
                  Notifications & Real-Time Activity Alerts
                </h2>
                <p className="text-xs text-luxury-brown-300">
                  Strict tenant-isolated notification stream for your authenticated role ({currentRole}).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={refreshNotificationsFromServer}
                  disabled={isLoadingNotifications}
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-luxury-beige-100 text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingNotifications ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNotificationPageFilter('all');
                    setNotificationPage(1);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer ${
                    notificationPageFilter === 'all'
                      ? 'bg-luxury-gold-500 text-luxury-brown-950'
                      : 'bg-white/10 text-luxury-beige-100 hover:bg-white/15'
                  }`}
                >
                  All ({visibleRoleNotifications.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNotificationPageFilter('unread');
                    setNotificationPage(1);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer ${
                    notificationPageFilter === 'unread'
                      ? 'bg-luxury-gold-500 text-luxury-brown-950'
                      : 'bg-white/10 text-luxury-beige-100 hover:bg-white/15'
                  }`}
                >
                  Unread ({unreadCount})
                </button>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllNotificationsAsRead}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Mark All Read</span>
                  </button>
                )}
              </div>
            </div>

            {/* Opened / Selected Notification Full Detail Card */}
            {selectedNotification && (
              <div className="bg-gradient-to-br from-[#1C140E] via-[#261B13] to-[#1C140E] text-white rounded-3xl p-6 md:p-7 border-2 border-luxury-gold-500 shadow-2xl space-y-4 animate-fade-in">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-luxury-gold-500/20 pb-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-luxury-gold-500 text-luxury-brown-950 text-[10px] font-mono uppercase tracking-widest font-bold">
                        Opened Notification
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-luxury-gold-300 text-[10px] font-mono uppercase font-bold">
                        {selectedNotification.type}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase font-bold ${
                          selectedNotification.severity === 'success'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : selectedNotification.severity === 'warning'
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : selectedNotification.severity === 'error'
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                            : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                        }`}
                      >
                        {selectedNotification.severity || 'info'}
                      </span>
                    </div>
                    <h3 className="text-lg md:text-xl font-serif font-bold text-luxury-beige-50">
                      {selectedNotification.title}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedNotificationId(null)}
                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-luxury-beige-200 text-xs font-mono font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Close</span>
                  </button>
                </div>

                <div className="bg-black/30 border border-white/10 rounded-2xl p-4 md:p-5">
                  <p className="text-sm text-luxury-beige-100 leading-relaxed whitespace-pre-line">
                    {selectedNotification.message}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-1 text-xs font-mono text-luxury-brown-300">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="flex items-center gap-1.5 text-luxury-gold-300">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Timestamp: {selectedNotification.createdAt}</span>
                    </span>
                    <span>ID: {selectedNotification.id}</span>
                    {selectedNotification.entityId && (
                      <span>Reference: {selectedNotification.entityId}</span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {selectedTargetLink && (
                      <button
                        type="button"
                        onClick={() => handleNavigateNotificationLink(selectedTargetLink)}
                        className="px-4 py-2 rounded-xl bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 text-xs font-mono font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
                      >
                        <span>Go to Related Section ({selectedTargetLink})</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Event Type Filter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              {(currentRole === 'SuperAdmin'
                ? ['all', 'registration', 'approval', 'suspension', 'subscription']
                : ['all', 'booking', 'checkin', 'checkout', 'invoice', 'payment', 'expense', 'staff', 'subscription']
              ).map((typeKey) => (
                <button
                  key={typeKey}
                  type="button"
                  onClick={() => {
                    setNotificationTypeFilter(typeKey);
                    setNotificationPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-mono uppercase tracking-wider font-bold transition-colors cursor-pointer ${
                    notificationTypeFilter === typeKey
                      ? 'bg-luxury-brown-900 text-luxury-gold-300 shadow-xs'
                      : 'bg-white border border-luxury-brown-200 text-luxury-brown-600 hover:bg-luxury-beige-100'
                  }`}
                >
                  {typeKey}
                </button>
              ))}
            </div>

            {notificationError && (
              <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-center justify-between text-xs text-rose-800">
                <div className="flex items-center gap-2 font-medium">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{notificationError}</span>
                </div>
                <button
                  type="button"
                  onClick={refreshNotificationsFromServer}
                  className="px-3 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded-lg font-mono font-bold cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            <div className="bg-white rounded-3xl border border-luxury-brown-100 shadow-sm divide-y divide-luxury-brown-100 overflow-hidden">
              {isLoadingNotifications && paginatedList.length === 0 ? (
                <div className="p-12 text-center space-y-2">
                  <RefreshCw className="w-8 h-8 text-luxury-gold-500 animate-spin mx-auto" />
                  <p className="text-base font-serif font-bold text-luxury-brown-900">
                    Syncing Notification History...
                  </p>
                </div>
              ) : paginatedList.length === 0 ? (
                <div className="p-12 text-center space-y-2">
                  <Bell className="w-8 h-8 text-luxury-brown-300 mx-auto" />
                  <p className="text-base font-serif font-bold text-luxury-brown-900">
                    {notificationPageFilter === 'unread' ? 'No unread notifications' : 'No notifications found'}
                  </p>
                  <p className="text-xs text-luxury-brown-500">
                    You are all caught up on alerts for this portal.
                  </p>
                </div>
              ) : (
                paginatedList.map((item) => {
                  const targetLink = resolveNotificationActionLink(item, currentRole);
                  const isCurrentlySelected = item.id === selectedNotificationId;
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        if (!item.isRead) handleMarkNotificationAsRead(item.id);
                        setSelectedNotificationId(item.id);
                      }}
                      className={`p-5 flex items-start justify-between gap-4 transition-colors cursor-pointer ${
                        isCurrentlySelected
                          ? 'bg-luxury-gold-500/15 ring-2 ring-inset ring-luxury-gold-500'
                          : item.isRead
                          ? 'bg-white hover:bg-luxury-beige-50/60'
                          : 'bg-luxury-gold-500/5 hover:bg-luxury-gold-500/10'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {!item.isRead && <span className="w-2 h-2 rounded-full bg-luxury-gold-500 shrink-0" />}
                          <h4 className={`text-sm ${item.isRead ? 'font-semibold text-luxury-brown-800' : 'font-bold text-luxury-brown-950'}`}>
                            {item.title}
                          </h4>
                          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-luxury-beige-100 text-luxury-brown-700 font-bold">
                            {item.type}
                          </span>
                          {isCurrentlySelected && (
                            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-luxury-brown-950 text-luxury-gold-400 font-bold">
                              Opened
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-luxury-brown-600 leading-relaxed">{item.message}</p>
                        <div className="flex items-center gap-4 pt-1 text-[11px] font-mono text-luxury-brown-400">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {item.createdAt}
                          </span>
                          {targetLink && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!item.isRead) handleMarkNotificationAsRead(item.id);
                                handleNavigateNotificationLink(targetLink);
                              }}
                              className="text-luxury-gold-700 font-bold flex items-center gap-1 hover:underline cursor-pointer"
                            >
                              Go to Module <ExternalLink className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!item.isRead) handleMarkNotificationAsRead(item.id);
                            setSelectedNotificationId(item.id);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-luxury-brown-950 hover:bg-luxury-brown-800 text-luxury-gold-300 text-[11px] font-mono font-bold transition-colors cursor-pointer"
                        >
                          {isCurrentlySelected ? 'Viewing' : 'View'}
                        </button>
                        {!item.isRead && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMarkNotificationAsRead(item.id);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-luxury-beige-100 hover:bg-luxury-gold-500 hover:text-luxury-brown-950 text-luxury-brown-800 text-[11px] font-mono font-bold shrink-0 transition-colors cursor-pointer"
                          >
                            Mark Read
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Pagination Footer */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between bg-white px-5 py-3 rounded-2xl border border-luxury-brown-100 text-xs font-mono">
                <span className="text-luxury-brown-600">
                  Page <strong>{safePage}</strong> of <strong>{totalPages}</strong> ({typeFiltered.length} notifications)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setNotificationPage(Math.max(1, safePage - 1))}
                    className="px-3 py-1.5 rounded-lg border border-luxury-brown-200 disabled:opacity-40 hover:bg-luxury-beige-50 font-bold cursor-pointer"
                  >
                    ← Prev
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setNotificationPage(Math.min(totalPages, safePage + 1))}
                    className="px-3 py-1.5 rounded-lg border border-luxury-brown-200 disabled:opacity-40 hover:bg-luxury-beige-50 font-bold cursor-pointer"
                  >
                    Next →
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      }

      case 'profile':
        return (
          <ProfileSettingsView
            activeSection={profileSection}
            onSelectSection={(sec) => {
              setProfileSection(sec as any);
              try {
                sessionStorage.setItem('pms_profile_section', sec);
              } catch {}
            }}
            currentRole={currentRole}
            loggedInUser={loggedInUser}
            hotels={hotels}
            packages={packages}
            systemWebsite={systemWebsite}
            selectedHotelId={selectedHotelId}
            onSelectHotel={setSelectedHotelId}
            rawStaff={rawStaff}
            hotelSettings={hotelSettings}
            onUpdateGlobalHotels={handleUpdateGlobalHotels}
            onUpdateGlobalStaff={handleUpdateGlobalStaff}
            onAddAuditLog={handleAddAuditLogDirectly}
          />
        );
      default:
        return <div className="p-8 text-center text-luxury-brown-500">Selection Tab under construction.</div>;
    }
};
