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
export function getAllGyms(): GymSettingsItem[];
export function updateGymSettings(gymId: string, updates: Partial<GymSettingsItem>): GymSettingsItem;
export function registerGym(gym: Partial<GymSettingsItem> & { id: string }): void;

export interface DemoMemberRecord {
  id: string;
  gymId: string;
  memberNumber: string;
  fullName: string;
  phone?: string;
  email?: string;
  joinDate: string;
  status: string;
  activePlanName?: string;
  planExpiryDate?: string;
  [key: string]: any;
}

export function findMembersByNumber(rawNumber: string, gymCode?: string): DemoMemberRecord[];
export function getMemberAttendanceLogs(gymId?: string, memberId?: string, memberNumber?: string): any[];
export function getMemberPaymentLogs(gymId?: string, memberId?: string, memberNumber?: string): any[];
export function addMember(member: DemoMemberRecord): DemoMemberRecord;
export function addDemoMember(member: DemoMemberRecord): DemoMemberRecord;
export function updateDemoMember(gymId: string, memberId: string, updates: Partial<DemoMemberRecord>): DemoMemberRecord | null;
export function deleteDemoMember(gymId: string, memberId: string): void;
export function getAllMembers(): DemoMemberRecord[];
export function getGymMembers(gymId: string): DemoMemberRecord[];
export function loadPersistedMembers(): DemoMemberRecord[];
export function savePersistedMembers(list: DemoMemberRecord[]): void;
export function syncPersistedMembers(): DemoMemberRecord[];
export function resetMembersForTesting(): void;

