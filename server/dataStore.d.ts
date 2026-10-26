export interface ExpenseItem {
  id: string;
  gymId: string;
  title: string;
  amount: number;
  category: string;
  date: string;
  reference?: string;
  recordedBy?: string;
  createdAt?: string;
}

export interface StaffItem {
  id: string;
  gymId: string;
  fullName: string;
  email: string;
  phone: string;
  role: string;
  designation: string;
  salary?: number;
  joinDate: string;
  isActive: boolean;
}

export interface GymSettingsItem {
  id: string;
  name: string;
  code: string;
  tagline?: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  email: string;
  taxNumber?: string;
  receiptPrefix?: string;
  memberPrefix?: string;
  logoUrl?: string;
}

export function getExpenses(gymId: string): ExpenseItem[];
export function addExpense(gymId: string, data: Omit<ExpenseItem, 'id' | 'gymId' | 'createdAt'>): ExpenseItem;
export function getStaff(gymId: string): StaffItem[];
export function addStaff(gymId: string, data: Omit<StaffItem, 'id' | 'gymId'>): StaffItem;
export function updateStaff(gymId: string, staffId: string, updates: Partial<StaffItem>): StaffItem | undefined;
export function getGymSettings(gymId: string): GymSettingsItem | null;
export function updateGymSettings(gymId: string, updates: Partial<GymSettingsItem>): GymSettingsItem;
