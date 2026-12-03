import React, { useState, useMemo } from 'react';
import { Room, Booking, GuestCheckIn, Invoice, Expense, Staff, HotelSettings, PosOrder, PosItem } from '@directstay/shared/types/pms';
import DirtyRoomsPanel from '../../housekeeping/DirtyRoomsPanel';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { DailyReportContext } from './context';
import { exportDailyReportCsv, exportDailyReportExcel } from './utils/exporters';
import { SummaryAndFilters } from './components/SummaryAndFilters';
import { LedgerTableSection } from './components/LedgerTableSection';
import { DeviationAuditSection } from './components/DeviationAuditSection';
import { BottomSummaryAndPrint } from './components/BottomSummaryAndPrint';

interface DailyReportViewProps {
  rooms: Room[];
  bookings: Booking[];
  checkins: GuestCheckIn[];
  invoices: Invoice[];
  expenses: Expense[];
  staff: Staff[];
  posOrders?: PosOrder[];
  posItems?: PosItem[];
  hotelSettings?: HotelSettings;
}

type DatePreset = 'today' | 'singleDate' | 'thisWeek' | 'thisMonth' | 'custom';
type FilterDateType = 'checkin' | 'checkout' | 'stay';

export default function DailyReportView({
  rooms,
  bookings,
  checkins,
  invoices,
  expenses: _expenses,
  staff,
  posOrders = [],
  posItems = [],
  hotelSettings
}: DailyReportViewProps) {
  // System context & reference dates (IST Default: Today)
  const [refTodayDate, setRefTodayDate] = useState(() => getTodayIst());
  const [datePreset, setDatePreset] = useState<DatePreset>('today');
  const [singleDate, setSingleDate] = useState(() => getTodayIst());
  const [customStartDate, setCustomStartDate] = useState(() => getTodayIst());
  const [customEndDate, setCustomEndDate] = useState(() => getTodayIst());
  
  // Advanced query toggles
  const [filterDateType, setFilterDateType] = useState<FilterDateType>('checkin');
  const [searchTerm, setSearchTerm] = useState('');
  const [bookingTypeFilter, setBookingTypeFilter] = useState<'all' | 'Walk-in' | 'Advance' | 'OTA'>('all');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<'all' | 'Cash' | 'UPI' | 'Card' | 'Bank'>('all');

  // Table states
  const [sortField, setSortField] = useState<string>('checkInDate');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  // Helper date calculations
  const startOfWeek = (dateStr: string) => {
    const d = new Date(dateStr);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday as start of week
    const mon = new Date(d.setDate(diff));
    return mon.toISOString().substring(0, 10);
  };

  const endOfWeek = (dateStr: string) => {
    const d = new Date(startOfWeek(dateStr));
    d.setDate(d.getDate() + 6);
    return d.toISOString().substring(0, 10);
  };

  const startOfMonth = (dateStr: string) => {
    const d = new Date(dateStr);
    return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().substring(0, 10);
  };

  const endOfMonth = (dateStr: string) => {
    const d = new Date(dateStr);
    return new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().substring(0, 10);
  };

  // Determine active date range based on preset
  const activeRange = useMemo(() => {
    switch (datePreset) {
      case 'today':
        return { start: refTodayDate, end: refTodayDate };
      case 'singleDate':
        return { start: singleDate, end: singleDate };
      case 'thisWeek':
        return { start: startOfWeek(refTodayDate), end: endOfWeek(refTodayDate) };
      case 'thisMonth':
        return { start: startOfMonth(refTodayDate), end: endOfMonth(refTodayDate) };
      case 'custom':
        return { start: customStartDate, end: customEndDate };
      default:
        return { start: refTodayDate, end: refTodayDate };
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [datePreset, refTodayDate, singleDate, customStartDate, customEndDate]);

  // Merge Bookings and Check-ins to get a unified list of operations records
  const unifiedRecords = useMemo(() => {
    const recordsMap = new Map<string, { booking?: Booking; checkin?: GuestCheckIn; invoice?: Invoice }>();

    // 1. Map all bookings
    bookings.forEach(b => {
      recordsMap.set(b.id, { booking: b });
    });

    // 2. Map/merge check-ins
    checkins.forEach(c => {
      const existing = recordsMap.get(c.id);
      if (existing) {
        existing.checkin = c;
      } else {
        recordsMap.set(c.id, { checkin: c });
      }
    });

    // 3. Map/merge invoices
    invoices.forEach(i => {
      const existing = recordsMap.get(i.bookingId);
      if (existing) {
        existing.invoice = i;
      } else {
        // Find by guest name and room number if bookingId doesn't exist
        const match = Array.from(recordsMap.values()).find(
          r => (r.booking?.id === i.bookingId) || 
               (r.checkin?.id === i.bookingId) || 
               (r.checkin?.guestName === i.guestName && r.checkin?.roomNumber === i.roomNumber)
        );
        if (match) {
          match.invoice = i;
        }
      }
    });

    // Convert merged maps to uniform report row items
    return Array.from(recordsMap.entries()).map(([id, item]) => {
      const b = item.booking;
      const c = item.checkin;
      const inv = item.invoice;

      // Guest details
      const guestName = c?.guestName || b?.guestName || 'Unknown Guest';
      const roomNumber = c?.roomNumber || b?.roomNumber || 'N/A';
      const checkInDate = c?.checkInDate || b?.checkInDate || '';
      const checkOutDate = c?.checkOutDate || b?.checkOutDate || '';
      
      // Look up Owner Name for current property/hotel.
      const hotelOwner = staff.find(s => s.department === 'Admin' || s.designation.toLowerCase().includes('owner'))?.name || hotelSettings?.name || 'Property Owner';

      // Financial breakdown: Prefer Invoice if available, fallback to Check-In or Booking calculation
      let bookingAmount = 0;
      let foodCharges = 0;
      let waterCharges = 0;
      let extraCharges = 0;
      let totalBill = 0;
      let discount = 0;
      let gst = 0;

      if (inv) {
        bookingAmount = inv.roomCharges;
        foodCharges = inv.foodCharges;
        waterCharges = inv.waterCharges;
        extraCharges = inv.otherCharges;
        discount = inv.discount || 0;
        gst = inv.gst || 0;
        totalBill = inv.finalAmount;
      } else {
        // Fallback calculations using GuestCheckIn or Booking
        const nights = c?.checkInDate && c?.checkOutDate ? 
          Math.max(1, Math.round(Math.abs(new Date(c.checkOutDate).getTime() - new Date(c.checkInDate).getTime()) / (1000 * 60 * 60 * 24))) : 
          (b?.nights || 1);

        bookingAmount = c ? (c.roomRate * nights) : (b?.bookingAmount || (b?.roomType ? 2000 * nights : 0));
        
        // Sum custom extra charges from check-in payments
        if (c?.extraCharges) {
          c.extraCharges.forEach(ec => {
            if (ec.category === 'Food') {
              foodCharges += ec.amount;
            } else if (ec.description.toLowerCase().includes('water') || ec.description.toLowerCase().includes('bottle')) {
              waterCharges += ec.amount;
            } else {
              extraCharges += ec.amount;
            }
          });
        }

        // Subtotal
        const subtotal = bookingAmount + foodCharges + waterCharges + extraCharges;
        
        // Dynamic tax calculation (e.g. 5% if subtotal < 3000, 12% if 3000-7500, 18% if > 7500)
        const taxRate = subtotal > 7500 ? 0.18 : subtotal > 3000 ? 0.12 : 0.05;
        gst = Math.round(subtotal * taxRate);
        discount = c?.discountAmount || 0;
        totalBill = subtotal + gst - discount;
      }

      // Payments calculations
      let paidAmount = 0;
      let paymentMethod: 'Cash' | 'UPI' | 'Card' | 'Bank' = 'Cash';

      if (c?.payments && c.payments.length > 0) {
        paidAmount = c.payments.reduce((sum, p) => sum + p.amount, 0);
        // Determine primary payment method based on largest amount paid
        const methodSums = c.payments.reduce((acc, p) => {
          const method = p.paymentMethod || 'Cash';
          acc[method] = (acc[method] || 0) + p.amount;
          return acc;
        }, {} as Record<string, number>);

        let maxVal = -1;
        Object.entries(methodSums).forEach(([method, val]) => {
          if (val > maxVal) {
            maxVal = val;
            paymentMethod = method as any;
          }
        });
      } else {
        // Fallback to advanceAmount on checkin or booking
        paidAmount = c ? c.advanceAmount : (b?.advanceAmount || 0);
        paymentMethod = (c ? (c.paymentMethod || 'Cash') : (b?.paymentMethod === 'Online' ? 'UPI' : (b?.paymentMethod || 'Cash'))) as any;
      }

      const pendingAmount = Math.max(0, totalBill - paidAmount);

      // Booking Type
      let bookingType: 'Walk-in' | 'Advance' | 'OTA' = 'Walk-in';
      const bSource = b?.bookingSource || 'Walk-in';
      if (['OYO', 'Agoda', 'Booking.com', 'Goibibo', 'MakeMyTrip'].includes(bSource)) {
        bookingType = 'OTA';
      } else if (b && !b.isCheckedIn) {
        bookingType = 'Advance';
      }

      const otaName = bookingType === 'OTA' ? bSource : '';

      return {
        id,
        guestName,
        ownerName: hotelOwner,
        roomNumber,
        bookingAmount,
        extraCharges,
        foodCharges,
        waterCharges,
        totalBill,
        paymentMethod,
        bookingType,
        otaName,
        paidAmount,
        pendingAmount,
        checkInDate,
        checkOutDate,
        rawBooking: b,
        rawCheckin: c
      };
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookings, checkins, invoices, staff]);

  // Filter records by Date range, Search, Booking Type, and Payment Method
  const filteredRecords = useMemo(() => {
    return unifiedRecords.filter(r => {
      // 1. Date Range filtering
      const dateToCompare = 
        filterDateType === 'checkin' ? r.checkInDate : 
        filterDateType === 'checkout' ? r.checkOutDate : 
        null;

      if (filterDateType === 'stay') {
        // Any active stay overlap with activeRange
        const stayIn = r.checkInDate;
        const stayOut = r.checkOutDate;
        const start = activeRange.start;
        const end = activeRange.end;
        if (!stayIn || !stayOut) return false;
        // overlap condition
        if (stayIn > end || stayOut < start) return false;
      } else {
        if (!dateToCompare) return false;
        if (dateToCompare < activeRange.start || dateToCompare > activeRange.end) {
          return false;
        }
      }

      // 2. Booking Type filter
      if (bookingTypeFilter !== 'all' && r.bookingType !== bookingTypeFilter) {
        return false;
      }

      // 3. Payment Method filter
      if (paymentMethodFilter !== 'all' && r.paymentMethod !== paymentMethodFilter) {
        return false;
      }

      // 4. Search filter
      if (searchTerm) {
        const query = searchTerm.toLowerCase();
        return (
          r.id.toLowerCase().includes(query) ||
          r.guestName.toLowerCase().includes(query) ||
          r.roomNumber.toLowerCase().includes(query) ||
          r.ownerName.toLowerCase().includes(query) ||
          r.otaName.toLowerCase().includes(query)
        );
      }

      return true;
    });
  }, [unifiedRecords, activeRange, filterDateType, bookingTypeFilter, paymentMethodFilter, searchTerm]);

  // Aggregate stats at the bottom & for cards
  const aggregates = useMemo(() => {
    let totalBusiness = 0;
    let totalCashReceived = 0;
    let totalUPIReceived = 0;
    let totalCardReceived = 0;
    let totalBankTransfer = 0;
    let totalOTAReceived = 0;
    let totalPendingPayment = 0;
    let totalExtraCharges = 0;
    let totalFoodSales = 0;
    let totalWaterBottleSales = 0;

    // Advance booking specific metrics
    let totalAdvanceBookingsCount = 0;
    let totalAdvanceAmountReceived = 0;
    let pendingAdvanceAmount = 0;
    let advanceCashReceived = 0;
    let advanceUPIReceived = 0;
    let advanceCardBankReceived = 0;
    let totalAdvanceBookingValue = 0;

    filteredRecords.forEach(r => {
      totalBusiness += r.totalBill;
      totalPendingPayment += r.pendingAmount;
      totalExtraCharges += r.extraCharges;
      totalFoodSales += r.foodCharges;
      totalWaterBottleSales += r.waterCharges;

      // Split paid amounts by actual recorded payment methods or fallback
      const c = r.rawCheckin;
      if (c?.payments && c.payments.length > 0) {
        c.payments.forEach(p => {
          if (p.paymentMethod === 'Cash') totalCashReceived += p.amount;
          else if (p.paymentMethod === 'UPI') totalUPIReceived += p.amount;
          else if (p.paymentMethod === 'Card') totalCardReceived += p.amount;
          else if (p.paymentMethod === 'Bank') totalBankTransfer += p.amount;
        });
      } else {
        // fallback mapping
        if (r.paymentMethod === 'Cash') totalCashReceived += r.paidAmount;
        else if (r.paymentMethod === 'UPI') totalUPIReceived += r.paidAmount;
        else if (r.paymentMethod === 'Card') totalCardReceived += r.paidAmount;
        else if (r.paymentMethod === 'Bank') totalBankTransfer += r.paidAmount;
      }

      // OTA receipts
      if (r.bookingType === 'OTA') {
        totalOTAReceived += r.paidAmount;
      }

      // Advance Booking calculations
      if (r.bookingType === 'Advance') {
        totalAdvanceBookingsCount += 1;
        totalAdvanceAmountReceived += r.paidAmount;
        pendingAdvanceAmount += r.pendingAmount;
        totalAdvanceBookingValue += r.totalBill;

        if (r.paymentMethod === 'Cash') {
          advanceCashReceived += r.paidAmount;
        } else if (r.paymentMethod === 'UPI') {
          advanceUPIReceived += r.paidAmount;
        } else if (r.paymentMethod === 'Card' || r.paymentMethod === 'Bank' || r.paymentMethod === 'Online') {
          advanceCardBankReceived += r.paidAmount;
        }
      }
    });

    return {
      totalBusiness,
      totalCashReceived,
      totalUPIReceived,
      totalCardReceived,
      totalBankTransfer,
      totalOTAReceived,
      totalPendingPayment,
      totalExtraCharges,
      totalFoodSales,
      totalWaterBottleSales,
      totalAdvanceBookingsCount,
      totalAdvanceAmountReceived,
      pendingAdvanceAmount,
      advanceCashReceived,
      advanceUPIReceived,
      advanceCardBankReceived,
      totalAdvanceBookingValue
    };
  }, [filteredRecords]);

  // Sorting logic
  const sortedRecords = useMemo(() => {
    const data = [...filteredRecords];
    data.sort((a, b) => {
      let valA = (a as any)[sortField];
      let valB = (b as any)[sortField];

      if (typeof valA === 'string') {
        valA = valA.toLowerCase();
        valB = valB.toLowerCase();
      }

      if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
      if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
    return data;
  }, [filteredRecords, sortField, sortDirection]);

  // Pagination logic
  const paginatedRecords = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return sortedRecords.slice(startIndex, startIndex + itemsPerPage);
  }, [sortedRecords, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(sortedRecords.length / itemsPerPage);

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc'); // default to descending
    }
    setCurrentPage(1);
  };

  // Export Utilities
  const handlePrint = () => {
    window.print();
  };

  const handleCSVExport = () => exportDailyReportCsv({ activeRange, filterDateType, sortedRecords, aggregates });
  const handleExcelExport = () => exportDailyReportExcel({ activeRange, filterDateType, sortedRecords, aggregates });

  const ctxValue = { rooms, bookings, checkins, invoices, staff, posOrders, posItems, hotelSettings, refTodayDate, setRefTodayDate, datePreset, setDatePreset, singleDate, setSingleDate, customStartDate, setCustomStartDate, customEndDate, setCustomEndDate, filterDateType, setFilterDateType, searchTerm, setSearchTerm, bookingTypeFilter, setBookingTypeFilter, paymentMethodFilter, setPaymentMethodFilter, sortField, sortDirection, currentPage, setCurrentPage, itemsPerPage, setItemsPerPage, activeRange, filteredRecords, aggregates, sortedRecords, paginatedRecords, totalPages, handleSort, handlePrint, handleCSVExport, handleExcelExport };

  return (
    <DailyReportContext.Provider value={ctxValue}>
      <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6">
        <SummaryAndFilters />
        <LedgerTableSection />
        <DirtyRoomsPanel rooms={rooms} checkins={checkins} />
        <DeviationAuditSection />
        <BottomSummaryAndPrint />
      </div>
    </DailyReportContext.Provider>
  );
}
