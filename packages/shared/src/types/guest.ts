/** A registered guest profile (stored in the `custom_guests` collection, one document per guest). */
export interface Guest {
  id: string;
  hotelId: string;
  name: string;
  mobile: string;
  email?: string;
  nationality?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  companyName?: string;
  gstNumber?: string;
  isVip?: boolean;
  notes?: string;
  /** ID proof */
  idType?: 'Aadhaar' | 'PAN' | 'Passport' | 'Driving License' | 'Voter ID' | 'Other';
  idTypeLabel?: string;
  idNumber?: string;
  idProofFileData?: string;
  idProofBackFileData?: string;
  createdAt?: string;
  updatedAt?: string;
}

/** Fields a client may send when creating/updating a guest. */
export type GuestInput = Omit<Guest, 'id' | 'hotelId' | 'createdAt' | 'updatedAt'> & { id?: string };
