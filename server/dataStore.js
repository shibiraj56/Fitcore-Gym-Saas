/**
 * GymStack SaaS — Server-Side Data Store
 * Provides fallback in-memory data for Serverless API Handlers in test/demo mode
 */

const INITIAL_EXPENSES = [
  {
    id: 'exp-1',
    gymId: 'young-fitness',
    title: 'Monthly Rent - Pro Center Facility',
    amount: 85000,
    category: 'rent',
    date: '2026-10-01',
    reference: 'RENT-OCT-2026',
    recordedBy: 'Finance Lead',
  },
  {
    id: 'exp-2',
    gymId: 'young-fitness',
    title: 'Electricity & Commercial HVAC',
    amount: 22400,
    category: 'utilities',
    date: '2026-10-05',
    reference: 'EB-OCT-4481',
    recordedBy: 'Facility Manager',
  },
  {
    id: 'exp-yz-1',
    gymId: 'young-zone-fitness',
    title: 'Zone Rent & Leasehold',
    amount: 60000,
    category: 'rent',
    date: '2026-10-01',
    reference: 'YZ-RENT-OCT',
    recordedBy: 'Zone Manager',
  },
];

const INITIAL_STAFF = [
  {
    id: 'stf-1',
    gymId: 'young-fitness',
    fullName: 'Rahul Varma',
    email: 'rahul.coach@youngfitness.com',
    phone: '+91 98765 11223',
    role: 'trainer',
    designation: 'Head Strength Coach',
    salary: 45000,
    joinDate: '2024-03-15',
    isActive: true,
  },
  {
    id: 'stf-yz-1',
    gymId: 'young-zone-fitness',
    fullName: 'Siddharth Rao',
    email: 'sid.coach@youngzone.com',
    phone: '+91 98765 33445',
    role: 'trainer',
    designation: 'Zone Strength Coach',
    salary: 40000,
    joinDate: '2024-06-01',
    isActive: true,
  },
];

const INITIAL_GYMS = {
  'young-fitness': {
    id: 'young-fitness',
    name: 'Young Fitness Center',
    code: 'YF',
    tagline: 'Premier Strength & Athletic Training Facility',
    address: 'Road No. 36, Jubilee Hills',
    city: 'Hyderabad',
    state: 'Telangana',
    pincode: '500033',
    phone: '+91 98765 43210',
    email: 'contact@youngfitness.com',
    taxNumber: '36AABCU9603R1ZM',
    receiptPrefix: 'REC-YF',
    memberPrefix: 'YF',
  },
  'young-zone-fitness': {
    id: 'young-zone-fitness',
    name: 'Young Zone Fitness Hub',
    code: 'YZF',
    tagline: 'High-Performance Functional Fitness & Conditioning',
    address: 'Plot 42, Hitec City Main Road',
    city: 'Hyderabad',
    state: 'Telangana',
    pincode: '500081',
    phone: '+91 98765 88990',
    email: 'admin@youngzone.com',
    taxNumber: '36AABCU9603R2ZN',
    receiptPrefix: 'REC-YZ',
    memberPrefix: 'YZ',
  },
};

let expenses = [...INITIAL_EXPENSES];
let staff = [...INITIAL_STAFF];
let gyms = { ...INITIAL_GYMS };

export function getExpenses(gymId) {
  return expenses.filter((e) => e.gymId === gymId);
}

export function addExpense(gymId, data) {
  const newExpense = {
    ...data,
    id: `exp-${Date.now()}`,
    gymId,
    createdAt: new Date().toISOString(),
  };
  expenses = [newExpense, ...expenses];
  return newExpense;
}

export function getStaff(gymId) {
  return staff.filter((s) => s.gymId === gymId);
}

export function addStaff(gymId, data) {
  const newStaff = {
    ...data,
    id: `stf-${Date.now()}`,
    gymId,
  };
  staff = [...staff, newStaff];
  return newStaff;
}

export function updateStaff(gymId, staffId, updates) {
  staff = staff.map((s) => (s.gymId === gymId && s.id === staffId ? { ...s, ...updates } : s));
  return staff.find((s) => s.gymId === gymId && s.id === staffId);
}

export function getGymSettings(gymId) {
  return gyms[gymId] || null;
}

export function updateGymSettings(gymId, updates) {
  gyms[gymId] = { ...(gyms[gymId] || { id: gymId }), ...updates, updatedAt: new Date().toISOString() };
  return gyms[gymId];
}
