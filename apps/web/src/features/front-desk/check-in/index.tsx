import React from 'react';
import { Users, UserCheck } from 'lucide-react';
import type { CheckInFormViewProps } from './types';
import { useCheckInForm } from './hooks/useCheckInForm';
import { useGuestRegistrationState } from './hooks/useGuestRegistrationState';
import { createExistingCheckInActions } from './utils/createExistingCheckInActions';
import { useCheckInFormActions } from './hooks/useCheckInFormActions';
import { createReservationAction } from './utils/createReservationAction';
import { createSaveCheckIn } from './utils/createSaveCheckIn';
import { createRegistrationPrintActions } from './utils/createRegistrationPrintActions';
import GuestRegistrationPrint from './components/GuestRegistrationPrint';
import RegistrationConfiguration from './modals/RegistrationConfiguration';
import GuestRegistrationPreview from './modals/GuestRegistrationPreview';
import CheckInForm from './tabs/CheckInForm';
import Folios from './tabs/Folios';
import CForm from './tabs/CForm';

export default function CheckInFormView(props: CheckInFormViewProps) {
  const state = useCheckInForm(props);
  const registration = useGuestRegistrationState(state);
  const existingCheckIn = createExistingCheckInActions(registration);
  const formActions = useCheckInFormActions(existingCheckIn);
  const reservationAction = createReservationAction(formActions);
  const saveCheckIn = createSaveCheckIn(reservationAction);
  const model = createRegistrationPrintActions(saveCheckIn);
  const {
    selectedBooking, setSelectedBooking, whatsappStatus, effectiveMode, setActiveSubTab,
    switchWorkflowTab, activeSubTab,
  } = model;

  return (
    <div className="space-y-6">
      
      {/* Dynamic CSS Print Overrides */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #pms-print-frame, #pms-print-frame * {
            visibility: visible;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #pms-print-frame {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            background: white !important;
            color: #17120F !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .no-print {
            display: none !important;
          }
        }
        @page {
          size: A4 portrait;
          margin: 8mm;
        }
      `}</style>

      {/* A4 Portrait Luxury Printed GRC Slip Layout */}
      <GuestRegistrationPrint model={model} />

      {/* Main Front Desk UI layout (Excluded during browser window printing) */}
      <div className="no-print space-y-6">
        
        {/* Header Block */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-luxury-brown-100 pb-4 gap-3">
          <div>
            <h1 className="text-2xl font-serif text-luxury-brown-950 font-semibold tracking-wide flex items-center gap-2">
              <UserCheck className="w-6 h-6 text-[#9E2A2B]" /> Guest Registration & Booking Form
            </h1>
            <p className="text-xs text-luxury-brown-405">Configure guest records, handle tariffs, and generate sign-ready GRC compliance slips.</p>
          </div>
          {selectedBooking && (
            <button
              onClick={() => setSelectedBooking(null)}
              className="px-3 py-1.5 bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
            >
              Clear Selected ({selectedBooking.guestName})
            </button>
          )}
        </div>

        {/* Hotel branding & GST settings centralized in Profile Settings */}
      <RegistrationConfiguration model={model} />

        {/* WhatsApp success notification log */}
        {whatsappStatus && (
          <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 p-2.5 text-xs font-bold font-mono rounded-lg animate-fade-in">
            {whatsappStatus}
          </div>
        )}

        {/* 2. ACTIONS PANEL FOR SAVED CHECKIN SLIPS */}
      <GuestRegistrationPreview model={model} />

        {/* Sub-Navigation Bar shown ONLY on Walk-In Booking page (kept unchanged as requested) */}
        {effectiveMode === 'walkin' && (
          <div className="flex border-b border-luxury-brown-200 bg-white rounded-t-xl overflow-hidden shadow-xs">
          <button
            type="button"
            onClick={() => {
              setActiveSubTab('form');
              setSelectedBooking(null);
              if (effectiveMode === 'walkin') switchWorkflowTab('checkin');
            }}
            className={`flex-1 py-3 px-4 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 border-b-2 transition-all cursor-pointer ${
              activeSubTab === 'form' && selectedBooking !== null
                ? 'border-[#9E2A2B] text-[#9E2A2B] bg-luxury-beige-50/50'
                : activeSubTab === 'form' && effectiveMode !== 'walkin'
                ? 'border-[#9E2A2B] text-[#9E2A2B] bg-luxury-beige-50/50'
                : 'border-transparent text-luxury-brown-600 hover:text-luxury-brown-950 hover:bg-gray-50'
            }`}
          >
            <UserCheck className="w-4 h-4" /> Advance Booking Check-In
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveSubTab('form');
              setSelectedBooking(null);
              if (effectiveMode !== 'walkin') switchWorkflowTab('walkin');
            }}
            className={`flex-1 py-3 px-4 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 border-b-2 transition-all cursor-pointer ${
              activeSubTab === 'form' && effectiveMode === 'walkin' && !selectedBooking
                ? 'border-[#9E2A2B] text-[#9E2A2B] bg-luxury-beige-50/50'
                : 'border-transparent text-luxury-brown-600 hover:text-luxury-brown-950 hover:bg-gray-50'
            }`}
          >
            <Users className="w-4 h-4" /> Walk-In Booking
          </button>
        </div>
        )}

        {/* TAB 1: CHECK-IN / WALK-IN FORM */}
      <CheckInForm model={model} />

        {/* TAB 2: IN-HOUSE GUESTS & FOLIOS REGISTER */}
      <Folios model={model} />

        {/* TAB 3: BUREAU OF IMMIGRATION C-FORM REGISTER */}
      <CForm model={model} />

      </div>

    </div>
  );
}
