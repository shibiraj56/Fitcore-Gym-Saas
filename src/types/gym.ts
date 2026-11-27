export type UserRole = 'owner' | 'manager' | 'staff' | 'trainer';

export interface Gym {
  id: string;
  name: string;
  code: string; // e.g., 'YF', 'YZF'
  tagline?: string;
  logoUrl?: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  email: string;
  currency: string; // 'INR'
  currencySymbol: string; // '₹'
  taxNumber?: string; // GSTIN
  receiptPrefix: string; // e.g. 'REC-YF'
  memberPrefix: string; // e.g. 'YF'
  timezone?: string; // IANA timezone e.g. 'Asia/Kolkata'
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface UserProfile {
  id: string; // uid
  email: string;
  displayName: string;
  role: UserRole;
  gymId: string;
  gymName?: string;
  phone?: string;
  avatarUrl?: string;
  trainerId?: string;
  isActive?: boolean;
  status?: string;
  createdAt?: string;
}
