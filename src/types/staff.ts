export interface StaffMember {
  id: string;
  gymId: string;
  fullName: string;
  email: string;
  phone: string;
  designation: string; // e.g. Senior Fitness Trainer, Receptionist
  role: 'manager' | 'staff' | 'trainer';
  specialization?: string;
  salary?: number;
  isActive: boolean;
  joinedDate: string;
}
