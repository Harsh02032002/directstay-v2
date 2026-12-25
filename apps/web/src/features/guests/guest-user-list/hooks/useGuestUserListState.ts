import { useState, useMemo, useEffect } from 'react';
import { getPmsData, savePmsData } from '../../../../data/dummyData';
import { syncAllToSupabase } from '../../../../data/supabaseClient';
import { fetchCustomGuests, syncCustomGuestDiff } from '../../customGuestsApi';
import type { RegisteredGuest, GuestUserListViewProps } from '../shared';

export function useGuestUserListState({
  checkins = [],
  bookings = [],
  rooms = [],
  invoices = [],
  hotelId,
  hotelName = 'Hotel Grand Pavilion',
  initialSubTab = 'directory',
  onNavigateToCheckIn,
  onNavigateToBooking
}: GuestUserListViewProps): any {
  // Sub-tab: 'directory' | 'documents'
  const [activeSubTab, setActiveSubTab] = useState<'directory' | 'documents'>(initialSubTab);
  // Local storage key for manually created / custom registered guests
  const storageKey = `hotel_custom_registered_guests_${hotelId || 'default'}`;

  const [customGuests, setCustomGuests] = useState<RegisteredGuest[]>(() => {
    const merged: RegisteredGuest[] = [];
    const seen = new Set<string>();
    const addUnique = (arr: any) => {
      if (!Array.isArray(arr)) return;
      for (const g of arr) {
        if (!g || !g.name) continue;
        const k = String(g.id || `${g.name}-${g.mobile || ''}`).toLowerCase();
        if (seen.has(k)) continue;
        seen.add(k);
        merged.push(g);
      }
    };
    try {
      const pmsHotels: any[] = (getPmsData() as any)?.hotels || [];
      const matchedHotel = pmsHotels.find((h) => h && h.id === hotelId);
      addUnique(matchedHotel?.customGuests);
    } catch {}
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) addUnique(JSON.parse(saved));
    } catch {}
    return merged;
  });

  // Modal States
  const [showAddGuestModal, setShowAddGuestModal] = useState(false);
  const [selectedGuestForDetails, setSelectedGuestForDetails] = useState<RegisteredGuest | null>(null);

  // Form state for adding new guest
  const [newGuestForm, setNewGuestForm] = useState({
    name: '',
    mobile: '',
    email: '',
    nationality: 'Indian',
    aadhaarNumber: '',
    passportNumber: '',
    city: '',
    state: '',
    address: '',
    companyName: '',
    gstNumber: '',
    isVip: false,
    notes: ''
  });

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'in-house' | 'upcoming' | 'past' | 'vip'>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'stays' | 'spent' | 'name'>('recent');
  const getTodayGuestIso = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const getOffsetGuestIso = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const [guestDateFilterType, setGuestDateFilterType] = useState<'All' | 'Today' | 'Yesterday' | 'Date' | 'This Month' | 'Range'>('All');
  const [guestFilterSingleDate, setGuestFilterSingleDate] = useState<string>(getTodayGuestIso());
  const [guestFilterStartDate, setGuestFilterStartDate] = useState<string>(getOffsetGuestIso(-7));
  const [guestFilterEndDate, setGuestFilterEndDate] = useState<string>(getTodayGuestIso());

  // Guest profiles are stored on the server in the custom_guests collection; load them once per hotel
  useEffect(() => {
    if (!hotelId) return;
    let cancelled = false;
    void fetchCustomGuests(hotelId).then((serverGuests) => {
      if (cancelled || !serverGuests) return;
      setCustomGuests((prev) => {
        const byId = new Map<string, RegisteredGuest>();
        for (const g of serverGuests as RegisteredGuest[]) if (g?.id) byId.set(String(g.id), g);
        for (const g of prev) if (g?.id && !byId.has(String(g.id))) byId.set(String(g.id), g);
        return Array.from(byId.values());
      });
    });
    return () => {
      cancelled = true;
    };
  }, [hotelId]);

  // Save custom guests to localStorage and the server's custom_guests collection (syncs across devices + Check-In
  // search). Falls back to the legacy hotel-record sync only if the API is unreachable.
  const handleSaveCustomGuests = (updated: RegisteredGuest[]) => {
    const previous = customGuests;
    setCustomGuests(updated);
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch (e) {
      console.error('Failed to save guest to localStorage', e);
    }
    if (hotelId) {
      void syncCustomGuestDiff(hotelId, previous as any[], updated as any[]).then((ok) => {
        if (!ok) legacySaveToHotelRecord(updated);
      });
    }
  };

  const legacySaveToHotelRecord = (updated: RegisteredGuest[]) => {
    try {
      if (hotelId) {
        const pmsHotels: any[] = (getPmsData() as any)?.hotels || [];
        if (Array.isArray(pmsHotels) && pmsHotels.length > 0) {
          const nextHotels = pmsHotels.map((h) =>
            h && h.id === hotelId ? { ...h, customGuests: updated } : h
          );
          savePmsData({ hotels: nextHotels });
          syncAllToSupabase({ hotels: nextHotels }).catch(() => {});
        }
      }
    } catch {}
  };

  // Compile full guest directory from checkins, bookings, and custom guests
  const allGuests = useMemo(() => {
    const guestMap = new Map<string, RegisteredGuest>();

    const getNormalizedKey = (name: string, mobile: string) => {
      const cleanPhone = (mobile || '').replace(/\D/g, '').slice(-10);
      if (cleanPhone.length === 10) return `phone_${cleanPhone}`;
      return `name_${(name || '').trim().toLowerCase()}`;
    };

    // 1. Process Check-Ins (Most authoritative for In-House and ID proof)
    checkins.forEach((c) => {
      if (!c.guestName) return;
      const key = getNormalizedKey(c.guestName, c.mobile);
      // Stays are saved as 'Checked Out' (with a space) as well as 'CheckedOut'; both mean the guest has left.
      const stayStatus = String(c.status || '').toLowerCase().replace(/[\s_-]/g, '');
      const isCurrentlyInHouse = !(c as any).isCheckedOut && stayStatus !== 'checkedout' && stayStatus !== 'cancelled';
      const tariff = Number(c.roomRate || (c as any).tariff || c.totalAmount || 0);

      const existing = guestMap.get(key);
      const stayRecord = {
        id: c.id,
        type: 'checkin' as const,
        date: c.checkInDate || '',
        checkOutDate: c.checkOutDate,
        roomNumber: c.roomNumber || '',
        amount: tariff,
        status: isCurrentlyInHouse ? 'In-House' : (c.status || 'Checked-Out')
      };

      if (!existing) {
        guestMap.set(key, {
          id: `gst_${c.id}`,
          hotelId: c.hotelId || hotelId,
          name: c.guestName,
          mobile: c.mobile || '',
          email: c.emailAddress || '',
          aadhaarNumber: c.aadhaarNumber || '',
          passportNumber: c.passportNumber || '',
          nationality: c.nationality || 'Indian',
          city: c.city || '',
          state: c.state || '',
          address: c.address || '',
          companyName: c.companyName || '',
          gstNumber: c.gstNumber || '',
          isVip: Boolean((c as any).vipGuest || (c as any).isVip),
          notes: (c as any).notes || (c as any).specialRequests || '',
          totalStays: 1,
          totalSpent: tariff,
          pendingBalance: 0,
          lastStayDate: c.checkInDate,
          lastRoomNumber: c.roomNumber,
          currentStatus: isCurrentlyInHouse ? 'In-House' : 'Past Guest',
          idVerified: Boolean((c.aadhaarNumber && c.aadhaarNumber.length >= 8) || c.passportNumber),
          history: [stayRecord],
          createdAt: c.checkInDate || new Date().toISOString()
        });
      } else {
        existing.totalStays += 1;
        existing.totalSpent += tariff;
        if (isCurrentlyInHouse) existing.currentStatus = 'In-House';
        if (!existing.email && c.emailAddress) existing.email = c.emailAddress;
        if (!existing.aadhaarNumber && c.aadhaarNumber) existing.aadhaarNumber = c.aadhaarNumber;
        if (!existing.passportNumber && c.passportNumber) existing.passportNumber = c.passportNumber;
        if (!existing.city && c.city) existing.city = c.city;
        if (!existing.address && c.address) existing.address = c.address;
        if ((c as any).vipGuest || (c as any).isVip) existing.isVip = true;
        
        if (c.checkInDate && (!existing.lastStayDate || c.checkInDate > existing.lastStayDate)) {
          existing.lastStayDate = c.checkInDate;
          existing.lastRoomNumber = c.roomNumber;
        }
        existing.history.push(stayRecord);
      }
    });

    // 2. Process Bookings
    bookings.forEach((b) => {
      if (!b.guestName) return;
      const key = getNormalizedKey(b.guestName, b.mobile);
      const isConfirmed = b.status === 'Confirmed' || (b.status as string) === 'Booked';
      const existing = guestMap.get(key);

      const stayRecord = {
        id: b.id,
        type: 'booking' as const,
        date: b.checkInDate || '',
        checkOutDate: b.checkOutDate,
        roomNumber: b.roomNumber || '',
        amount: Number(b.advanceAmount || 0),
        status: b.status || 'Confirmed'
      };

      if (!existing) {
        guestMap.set(key, {
          id: `gst_bkg_${b.id}`,
          hotelId: b.hotelId || hotelId,
          name: b.guestName,
          mobile: b.mobile || '',
          email: b.email || '',
          aadhaarNumber: b.aadhaarNumber || '',
          nationality: 'Indian',
          address: b.address || '',
          isVip: false,
          notes: b.notes || '',
          totalStays: 1,
          totalSpent: Number(b.advanceAmount || 0),
          pendingBalance: 0,
          lastStayDate: b.checkInDate,
          lastRoomNumber: b.roomNumber,
          currentStatus: isConfirmed ? 'Upcoming' : 'Past Guest',
          idVerified: Boolean(b.aadhaarNumber && b.aadhaarNumber.length >= 8),
          history: [stayRecord],
          createdAt: b.checkInDate || new Date().toISOString()
        });
      } else {
        // If not already in-house and has confirmed upcoming booking
        if (existing.currentStatus !== 'In-House' && isConfirmed) {
          existing.currentStatus = 'Upcoming';
        }
        if (!existing.history.some(h => h.id === b.id)) {
          existing.totalStays += 1;
          existing.totalSpent += Number(b.advanceAmount || 0);
          existing.history.push(stayRecord);
        }
        if (!existing.email && b.email) existing.email = b.email;
        if (!existing.aadhaarNumber && b.aadhaarNumber) existing.aadhaarNumber = b.aadhaarNumber;
        if (!existing.address && b.address) existing.address = b.address;
      }
    });

    // 3. Process Custom Registered Guests
    customGuests.forEach((cg) => {
      const key = getNormalizedKey(cg.name, cg.mobile);
      if (!guestMap.has(key)) {
        guestMap.set(key, cg);
      } else {
        const existing = guestMap.get(key)!;
        if (cg.isVip) existing.isVip = true;
        if (cg.notes) existing.notes = cg.notes;
        if (cg.companyName) existing.companyName = cg.companyName;
        if (cg.gstNumber) existing.gstNumber = cg.gstNumber;
      }
    });

    // Match with Invoices for accurate total spent & pending dues
    invoices.forEach((inv) => {
      if (!inv.guestName) return;
      const key = getNormalizedKey(inv.guestName, inv.guestMobile || '');
      const existing = guestMap.get(key);
      if (existing) {
        const invTotal = Number(inv.totalAmount ?? (inv as any).grandTotal ?? 0);
        if (invTotal > existing.totalSpent) {
          existing.totalSpent = invTotal;
        }
        const invBalance = Number(inv.balanceAmount ?? (inv as any).balanceDue ?? 0);
        if (invBalance > 0) {
          existing.pendingBalance = Math.max(existing.pendingBalance, invBalance);
        }
      }
    });

    return Array.from(guestMap.values());
  }, [checkins, bookings, customGuests, invoices, hotelId]);

  // Filtered & Sorted Guests
  const filteredGuests = useMemo(() => {
    let result = [...allGuests];

    // Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(g => 
        g.name.toLowerCase().includes(q) ||
        g.mobile.includes(q) ||
        (g.email && g.email.toLowerCase().includes(q)) ||
        (g.aadhaarNumber && g.aadhaarNumber.includes(q)) ||
        (g.lastRoomNumber && g.lastRoomNumber.toLowerCase().includes(q)) ||
        (g.city && g.city.toLowerCase().includes(q))
      );
    }

    // Status filter
    if (statusFilter === 'in-house') {
      result = result.filter(g => g.currentStatus === 'In-House');
    } else if (statusFilter === 'upcoming') {
      result = result.filter(g => g.currentStatus === 'Upcoming');
    } else if (statusFilter === 'past') {
      result = result.filter(g => g.currentStatus === 'Past Guest' || g.currentStatus === 'Registered');
    } else if (statusFilter === 'vip') {
      result = result.filter(g => g.isVip || g.totalStays > 1 || g.totalSpent >= 10000);
    }

    if (guestDateFilterType !== 'All') {
      const todayIso = getTodayGuestIso();
      const yestIso = getOffsetGuestIso(-1);
      const monthPrefix = todayIso.slice(0, 7);
      result = result.filter(g => {
        const dStr = String(g.lastStayDate || g.createdAt || '').slice(0, 10);
        if (guestDateFilterType === 'Today') return dStr === todayIso;
        if (guestDateFilterType === 'Yesterday') return dStr === yestIso;
        if (guestDateFilterType === 'Date') return dStr === guestFilterSingleDate;
        if (guestDateFilterType === 'This Month') return dStr.startsWith(monthPrefix);
        if (guestDateFilterType === 'Range') {
          return (!guestFilterStartDate || dStr >= guestFilterStartDate) && (!guestFilterEndDate || dStr <= guestFilterEndDate);
        }
        return true;
      });
    }

    // Sorting
    result.sort((a, b) => {
      if (sortBy === 'recent') {
        return (b.lastStayDate || '').localeCompare(a.lastStayDate || '');
      }
      if (sortBy === 'stays') {
        return b.totalStays - a.totalStays;
      }
      if (sortBy === 'spent') {
        return b.totalSpent - a.totalSpent;
      }
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }
      return 0;
    });

    return result;
  }, [allGuests, searchQuery, statusFilter, sortBy, guestDateFilterType, guestFilterSingleDate, guestFilterStartDate, guestFilterEndDate]);

  // Key KPI Metrics
  const stats = useMemo(() => {
    const totalCount = allGuests.length;
    const inHouseCount = allGuests.filter(g => g.currentStatus === 'In-House').length;
    const repeatCount = allGuests.filter(g => g.totalStays > 1 || g.isVip).length;
    const verifiedCount = allGuests.filter(g => g.idVerified).length;
    const totalRevenue = allGuests.reduce((sum, g) => sum + g.totalSpent, 0);

    return { totalCount, inHouseCount, repeatCount, verifiedCount, totalRevenue };
  }, [allGuests]);

  // Document states & compiled records for Guest Documents & Identity Archival
  const [docSearch, setDocSearch] = useState('');
  const [docCategoryFilter, setDocCategoryFilter] = useState<'All' | 'GRC' | 'Aadhaar Card' | 'Passport' | 'Tax Invoice'>('All');
  const [viewingDocument, setViewingDocument] = useState<any | null>(null);

  return {
    checkins,
    bookings,
    rooms,
    invoices,
    hotelId,
    hotelName,
    initialSubTab,
    onNavigateToCheckIn,
    onNavigateToBooking,
    activeSubTab,
    setActiveSubTab,
    storageKey,
    customGuests,
    setCustomGuests,
    showAddGuestModal,
    setShowAddGuestModal,
    selectedGuestForDetails,
    setSelectedGuestForDetails,
    newGuestForm,
    setNewGuestForm,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    sortBy,
    setSortBy,
    getTodayGuestIso,
    getOffsetGuestIso,
    guestDateFilterType,
    setGuestDateFilterType,
    guestFilterSingleDate,
    setGuestFilterSingleDate,
    guestFilterStartDate,
    setGuestFilterStartDate,
    guestFilterEndDate,
    setGuestFilterEndDate,
    handleSaveCustomGuests,
    legacySaveToHotelRecord,
    allGuests,
    filteredGuests,
    stats,
    docSearch,
    setDocSearch,
    docCategoryFilter,
    setDocCategoryFilter,
    viewingDocument,
    setViewingDocument,
  };
}
