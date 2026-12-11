import React from 'react';
import { CheckCircle, XCircle, Utensils, Calendar, Layers, TrendingUp, FileText, Receipt, ChefHat, Pause, Users, QrCode } from 'lucide-react';
import { usePosView } from '../context';

export const PosViewHeader: React.FC = () => {
  const {
    orders,
    posAdvanceBookings,
    activeTab,
    setActiveTab,
    posNoticeMessage,
    setPosNoticeMessage,
    setShowHeldOrdersDrawer,
    heldOrders,
  } = usePosView();
  return (
    <>
      {/* Toast Notice Banner */}
      {posNoticeMessage && (
        <div className="bg-amber-600 text-white px-4 py-2.5 rounded-xl font-bold text-xs shadow-lg flex items-center justify-between animate-fade-in">
          <div className="flex items-center space-x-2">
            <CheckCircle className="w-4 h-4 text-amber-200" />
            <span>{posNoticeMessage}</span>
          </div>
          <button onClick={() => setPosNoticeMessage(null)} className="text-amber-200 hover:text-white">
            <XCircle className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Module Tabs Header */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between overflow-x-auto">
        <div className="flex items-center space-x-1">
          <button
            onClick={() => setActiveTab('terminal')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center space-x-1.5 transition-all ${
              activeTab === 'terminal'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Utensils className="w-4 h-4" />
            <span>POS Terminal</span>
          </button>

          <button
            onClick={() => setActiveTab('tables')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center space-x-1.5 transition-all ${
              activeTab === 'tables'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Table Map</span>
          </button>

          <button
            onClick={() => setActiveTab('kds')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center space-x-1.5 transition-all relative ${
              activeTab === 'kds'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <ChefHat className="w-4 h-4" />
            <span>Live KDS Screen</span>
            {orders.filter(o => o.kotSent && !o.isSettled).length > 0 && (
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('dashboard')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center space-x-1.5 transition-all ${
              activeTab === 'dashboard'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            <span>Dashboard</span>
          </button>

          <button
            onClick={() => setActiveTab('orders')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center space-x-1.5 transition-all ${
              activeTab === 'orders'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Receipt className="w-4 h-4" />
            <span>Order Register</span>
          </button>

          <button
            onClick={() => setActiveTab('catalog')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center space-x-1.5 transition-all ${
              activeTab === 'catalog'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Menu & Coupons</span>
          </button>

          <button
            onClick={() => setActiveTab('reports')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center space-x-1.5 transition-all ${
              activeTab === 'reports'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>POS Reports</span>
          </button>

          <button
            onClick={() => setActiveTab('qr_menu')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center space-x-1.5 transition-all cursor-pointer ${
              activeTab === 'qr_menu'
                ? 'bg-[color:var(--ds-primary,#17120F)] text-[#E5C158] border border-[color:var(--ds-accent,#C49A3A)] shadow-sm'
                : 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
            }`}
          >
            <QrCode className="w-4 h-4 text-[color:var(--ds-accent,#C49A3A)]" />
            <span>Digital Menu QR</span>
          </button>

          <button
            onClick={() => setActiveTab('advance_booking')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center space-x-1.5 transition-all cursor-pointer ${
              activeTab === 'advance_booking'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
            }`}
          >
            <Calendar className="w-4 h-4 text-emerald-600" />
            <span>Advance Food Booking</span>
            {posAdvanceBookings && posAdvanceBookings.filter(b => b.status !== 'Cancelled').length > 0 && (
              <span className="px-1.5 py-0.5 bg-emerald-600 text-white text-[10px] rounded-full font-bold ml-1">
                {posAdvanceBookings.filter(b => b.status !== 'Cancelled').length}
              </span>
            )}
          </button>
        </div>

        {/* Held Orders quick trigger */}
        {heldOrders.length > 0 && (
          <button
            onClick={() => setShowHeldOrdersDrawer(true)}
            className="px-3 py-1.5 bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold hover:bg-amber-200 flex items-center space-x-1.5"
          >
            <Pause className="w-3.5 h-3.5 text-amber-700" />
            <span>Held Orders ({heldOrders.length})</span>
          </button>
        )}
      </div>
    </>
  );
};
