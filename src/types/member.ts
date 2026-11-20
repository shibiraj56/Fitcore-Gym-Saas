export type MemberStatus = 'active' | 'expiring' | 'expired' | 'inactive';

export interface EmergencyContact {
  name: string;
  relationship: string;
  phone: string;
}

export interface Member {
  id: string;
  gymId: string;
  memberNumber: string; // e.g., 'YF-1001'
  fullName: string;
  phone: string;
  email?: string;
  gender: 'male' | 'female' | 'other';
  dob?: string;
  bloodGroup?: string;
  address?: string;
  emergencyContact?: EmergencyContact;
  joinDate: string; // YYYY-MM-DD
  status: MemberStatus;
  activePlanId?: string;
  activePlanName?: string;
  planExpiryDate?: string; // YYYY-MM-DD
  assignedTrainerId?: string;
  assignedTrainerName?: string;
  admittedBy?: string;
  notes?: string;
  whatsappOptOut?: boolean;
  whatsappOptOutDate?: string;
  createdAt: string;
  updatedAt?: string;
}
