/**
 * GymStack SaaS — Server-Side Data Store
 * Provides fallback in-memory data for Serverless API Handlers in test/demo mode
 */

import fs from 'fs';
import path from 'path';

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
  'hari_fitness': {
    id: 'hari_fitness',
    name: 'Hari Fitness',
    code: 'HF',
    tagline: 'Premier Strength & Training Facility',
    address: 'GymStack Facility, Main Road',
    city: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '600001',
    phone: '+91 98765 00000',
    email: 'contact@harifitness.com',
    taxNumber: '33AABCU9603R1ZM',
    receiptPrefix: 'REC-HF',
    memberPrefix: 'HK',
    currencySymbol: '₹',
  },
  'hari-fitness': {
    id: 'hari-fitness',
    name: 'Hari Fitness',
    code: 'HF',
    tagline: 'Premier Strength & Training Facility',
    address: 'GymStack Facility, Main Road',
    city: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '600001',
    phone: '+91 98765 00000',
    email: 'contact@harifitness.com',
    taxNumber: '33AABCU9603R1ZM',
    receiptPrefix: 'REC-HF',
    memberPrefix: 'HK',
    currencySymbol: '₹',
  },
  'power-club': {
    id: 'power-club',
    name: 'Power Club',
    code: 'PC',
    tagline: 'High-Intensity Strength & Powerlifting Center',
    address: 'Power Club Facility, Brigade Road',
    city: 'Bangalore',
    state: 'Karnataka',
    pincode: '560001',
    phone: '+91 98765 77889',
    email: 'admin@powerclub.in',
    taxNumber: '29AABCU9603R1ZM',
    receiptPrefix: 'REC-PC',
    memberPrefix: 'PC',
    currencySymbol: '₹',
  },
  'power_club': {
    id: 'power_club',
    name: 'Power Club',
    code: 'PC',
    tagline: 'High-Intensity Strength & Powerlifting Center',
    address: 'Power Club Facility, Brigade Road',
    city: 'Bangalore',
    state: 'Karnataka',
    pincode: '560001',
    phone: '+91 98765 77889',
    email: 'admin@powerclub.in',
    taxNumber: '29AABCU9603R1ZM',
    receiptPrefix: 'REC-PC',
    memberPrefix: 'PC',
    currencySymbol: '₹',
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

export function getAllGyms() {
  return Object.values(gyms);
}

export function updateGymSettings(gymId, updates) {
  gyms[gymId] = { ...(gyms[gymId] || { id: gymId }), ...updates, updatedAt: new Date().toISOString() };
  return gyms[gymId];
}

const INITIAL_MEMBERS = [
  {
    id: 'mem-yf-1',
    gymId: 'young-fitness',
    memberNumber: 'YF-1001',
    fullName: 'Rahul Sharma',
    phone: '9876543211',
    email: 'rahul.sharma@gmail.com',
    gender: 'male',
    dob: '1994-05-14',
    address: 'Madhapur, Hyderabad',
    joinDate: '2025-02-01',
    status: 'active',
    activePlanId: 'plan-yf-1',
    activePlanName: 'Pro Annual Athlete',
    planExpiryDate: '2027-02-01',
    notes: 'Focusing on strength.',
    createdAt: '2025-02-01T08:30:00Z',
  },
  {
    id: 'mem-yf-2',
    gymId: 'young-fitness',
    memberNumber: 'YF-1002',
    fullName: 'Priya Patel',
    phone: '9822345678',
    email: 'priya.patel@outlook.com',
    gender: 'female',
    dob: '1997-09-22',
    address: 'Jubilee Hills, Hyderabad',
    joinDate: '2025-03-10',
    status: 'active',
    activePlanId: 'plan-yf-2',
    activePlanName: 'Half-Yearly Strength',
    planExpiryDate: '2026-11-20',
    createdAt: '2025-03-10T09:15:00Z',
  },
  {
    id: 'mem-yf-inactive',
    gymId: 'young-fitness',
    memberNumber: 'YF-9999',
    fullName: 'Inactive User',
    phone: '9822349999',
    email: 'inactive@test.com',
    gender: 'male',
    joinDate: '2024-01-10',
    status: 'inactive',
    activePlanName: 'Expired Plan',
    planExpiryDate: '2024-06-10',
    createdAt: '2024-01-10T09:15:00Z',
  },
  {
    id: 'mem-yzf-1',
    gymId: 'young-zone-fitness',
    memberNumber: 'YZF-2001',
    fullName: 'Rohan Mehra',
    phone: '9819001122',
    email: 'rohan.mehra@crossfit.in',
    gender: 'male',
    dob: '1993-04-12',
    address: 'Road No 45, Jubilee Hills',
    joinDate: '2025-03-05',
    status: 'active',
    activePlanId: 'plan-yzf-1',
    activePlanName: 'Zone Elite Annual',
    planExpiryDate: '2027-03-05',
    createdAt: '2025-03-05T08:00:00Z',
  },
  {
    id: 'mem-hari-1',
    gymId: 'hari_fitness',
    memberNumber: '1001',
    fullName: 'Shibi',
    phone: '9876500001',
    email: 'shibi@harifitness.com',
    gender: 'male',
    joinDate: '2026-01-01',
    status: 'active',
    activePlanName: 'Basic Monthly',
    planExpiryDate: '2026-12-31',
    createdAt: '2026-01-01T10:00:00Z',
  },
  {
    id: 'mem_PC-HK001',
    gymId: 'hari_fitness',
    memberNumber: 'PC-HK001',
    fullName: 'Ashwin Udhayakannan',
    phone: '9876543219',
    email: 'ashwin.u@gmail.com',
    gender: 'male',
    dob: '1995-06-15',
    bloodGroup: 'O+',
    address: 'GymStack Facility, Main Road',
    joinDate: '2025-01-25',
    status: 'active',
    activePlanId: 'plan-hari-mid',
    activePlanName: 'mid',
    planExpiryDate: '2027-01-25',
    notes: 'Strength & conditioning.',
    createdAt: '2025-01-25T10:00:00Z',
  },
  {
    id: 'mem_HF_01',
    gymId: 'hari_fitness',
    memberNumber: 'HF_01',
    fullName: 'Harish Kumar',
    phone: '9876500002',
    email: 'harish@harifitness.com',
    gender: 'male',
    dob: '1996-03-20',
    bloodGroup: 'B+',
    address: 'GymStack Facility, Main Road',
    joinDate: '2026-01-10',
    status: 'active',
    activePlanId: 'plan-hari-mid',
    activePlanName: 'mid',
    planExpiryDate: '2027-02-15',
    notes: 'Regular morning fitness training.',
    createdAt: '2026-01-10T10:00:00Z',
  },
  {
    id: 'mem-yf-dup-1001',
    gymId: 'young-fitness',
    memberNumber: '1001',
    fullName: 'Suresh Kumar',
    phone: '9876510001',
    email: 'suresh.k@youngfitness.com',
    gender: 'male',
    joinDate: '2026-01-15',
    status: 'active',
    activePlanId: 'plan-yf-3',
    activePlanName: 'Quarterly Fitness Pass',
    planExpiryDate: '2027-04-01',
    createdAt: '2026-01-15T09:00:00Z',
  },
  {
    id: 'mem-yf-3',
    gymId: 'young-fitness',
    memberNumber: 'YF-1003',
    fullName: 'Arjun Verma',
    phone: '9845012345',
    email: 'arjun.verma@techcorp.in',
    gender: 'male',
    joinDate: '2025-04-01',
    status: 'active',
    activePlanId: 'plan-yf-3',
    activePlanName: 'Quarterly Fitness Pass',
    planExpiryDate: '2027-01-15',
    createdAt: '2025-04-01T10:00:00Z',
  },
  {
    id: 'mem-yf-4',
    gymId: 'young-fitness',
    memberNumber: 'YF-1004',
    fullName: 'Ananya Reddy',
    phone: '9988776655',
    email: 'ananya.reddy@gmail.com',
    gender: 'female',
    joinDate: '2025-05-15',
    status: 'active',
    activePlanId: 'plan-yf-1',
    activePlanName: 'Pro Annual Athlete',
    planExpiryDate: '2027-05-15',
    createdAt: '2025-05-15T11:00:00Z',
  },
  {
    id: 'mem-yzf-2',
    gymId: 'young-zone-fitness',
    memberNumber: 'YZF-2002',
    fullName: 'Divya Nambiar',
    phone: '9740112233',
    email: 'divya.nambiar@corp.com',
    gender: 'female',
    joinDate: '2025-04-12',
    status: 'active',
    activePlanId: 'plan-yzf-2',
    activePlanName: 'Zone 6-Month Functional',
    planExpiryDate: '2026-12-15',
    createdAt: '2025-04-12T17:30:00Z',
  },
  {
    id: 'mem-pc-001',
    gymId: 'power-club',
    memberNumber: 'PC001',
    fullName: 'Vikram Singh',
    phone: '9811223344',
    email: 'vikram.singh@powerclub.in',
    gender: 'male',
    joinDate: '2025-05-10',
    status: 'active',
    activePlanId: 'plan-pc-elite',
    activePlanName: 'Power Elite',
    planExpiryDate: '2027-05-10',
    createdAt: '2025-05-10T08:00:00Z',
  },
  {
    id: 'mem-pc-mem-2026-001',
    gymId: 'power-club',
    memberNumber: 'MEM/2026/001',
    fullName: 'Deepak Joshi',
    phone: '9822334455',
    email: 'deepak.joshi@powerclub.in',
    gender: 'male',
    joinDate: '2026-01-02',
    status: 'active',
    activePlanId: 'plan-pc-annual',
    activePlanName: 'Annual Power Pass',
    planExpiryDate: '2027-03-01',
    createdAt: '2026-01-02T09:30:00Z',
  },
];

const INITIAL_ATTENDANCE = [
  { id: 'att-1', gymId: 'young-fitness', memberId: 'mem-yf-1', memberNumber: 'YF-1001', date: '2026-11-01', checkInTime: '2026-11-01T07:15:00Z' },
  { id: 'att-2', gymId: 'young-fitness', memberId: 'mem-yf-1', memberNumber: 'YF-1001', date: '2026-10-30', checkInTime: '2026-10-30T07:22:00Z' },
  { id: 'att-3', gymId: 'young-fitness', memberId: 'mem-yf-1', memberNumber: 'YF-1001', date: '2026-10-28', checkInTime: '2026-10-28T07:10:00Z' },
  { id: 'att-4', gymId: 'hari_fitness', memberId: 'mem-hari-1', memberNumber: '1001', date: '2026-10-27', checkInTime: '2026-10-27T08:30:00Z' },
  { id: 'att-hk-1', gymId: 'hari_fitness', memberId: 'mem_PC-HK001', memberNumber: 'PC-HK001', date: '2026-11-01', checkInTime: '2026-11-01T07:30:00Z' },
  { id: 'att-hk-2', gymId: 'hari_fitness', memberId: 'mem_PC-HK001', memberNumber: 'PC-HK001', date: '2026-10-29', checkInTime: '2026-10-29T07:15:00Z' },
  { id: 'att-hf-1', gymId: 'hari_fitness', memberId: 'mem_HF_01', memberNumber: 'HF_01', date: '2026-11-01', checkInTime: '2026-11-01T08:00:00Z' },
  { id: 'att-pc-1', gymId: 'power-club', memberId: 'mem-pc-001', memberNumber: 'PC001', date: '2026-11-01', checkInTime: '2026-11-01T06:45:00Z' },
  { id: 'att-mem-1', gymId: 'power-club', memberId: 'mem-pc-mem-2026-001', memberNumber: 'MEM/2026/001', date: '2026-11-01', checkInTime: '2026-11-01T07:10:00Z' },
];

const INITIAL_PAYMENTS = [
  { id: 'pay-1', gymId: 'young-fitness', memberId: 'mem-yf-1', memberNumber: 'YF-1001', receiptNumber: 'REC-YF-2026-0001', amount: 18000, paymentMethod: 'upi', date: '2026-02-01', planName: 'Pro Annual Athlete' },
  { id: 'pay-2', gymId: 'hari_fitness', memberId: 'mem-hari-1', memberNumber: '1001', receiptNumber: 'REC-2026-0001', amount: 1000, paymentMethod: 'cash', date: '2026-10-20', planName: 'Basic Monthly' },
  { id: 'pay-hk-1', gymId: 'hari_fitness', memberId: 'mem_PC-HK001', memberNumber: 'PC-HK001', receiptNumber: 'REC-HF-2026-0001', amount: 15000, paymentMethod: 'upi', date: '2025-01-25', planName: 'mid' },
  { id: 'pay-hf-1', gymId: 'hari_fitness', memberId: 'mem_HF_01', memberNumber: 'HF_01', receiptNumber: 'REC-HF-2026-0002', amount: 15000, paymentMethod: 'upi', date: '2026-01-10', planName: 'mid' },
  { id: 'pay-pc-1', gymId: 'power-club', memberId: 'mem-pc-001', memberNumber: 'PC001', receiptNumber: 'REC-PC-2026-0001', amount: 20000, paymentMethod: 'card', date: '2025-05-10', planName: 'Power Elite' },
  { id: 'pay-mem-1', gymId: 'power-club', memberId: 'mem-pc-mem-2026-001', memberNumber: 'MEM/2026/001', receiptNumber: 'REC-PC-2026-0002', amount: 24000, paymentMethod: 'upi', date: '2026-01-02', planName: 'Annual Power Pass' },
];

export function getPersistenceFileCandidates() {
  const candidates = new Set();
  if (typeof process !== 'undefined' && typeof process.cwd === 'function') {
    candidates.add(path.resolve(process.cwd(), '.demo-members.json'));
  }
  try {
    if (typeof __dirname !== 'undefined' && __dirname) {
      candidates.add(path.resolve(__dirname, '..', '.demo-members.json'));
    }
  } catch {}
  // Authoritative project workspace locations for GymStack SaaS
  candidates.add(path.resolve('D:/gymstack', '.demo-members.json'));
  candidates.add(path.resolve('D:/sr-code-labs-gym-saas', '.demo-members.json'));
  return Array.from(candidates);
}

export function loadPersistedMembers() {
  const mergedMap = new Map();
  const candidates = getPersistenceFileCandidates();

  for (const filePath of candidates) {
    try {
      if (typeof fs !== 'undefined' && fs && typeof fs.existsSync === 'function' && fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf8');
        const data = JSON.parse(raw);
        if (Array.isArray(data)) {
          for (const item of data) {
            if (item && item.gymId && (item.memberNumber || item.id)) {
              const numKey = String(item.memberNumber || item.id).trim().toUpperCase();
              const key = `${item.gymId}:${numKey}`;
              if (!mergedMap.has(key)) {
                mergedMap.set(key, item);
              }
            }
          }
        }
      }
    } catch {}
  }

  return Array.from(mergedMap.values());
}

export function savePersistedMembers(list) {
  const candidates = getPersistenceFileCandidates();
  for (const filePath of candidates) {
    try {
      if (typeof fs !== 'undefined' && fs && typeof fs.writeFileSync === 'function') {
        const dir = path.dirname(filePath);
        if (dir && typeof fs.existsSync === 'function' && fs.existsSync(dir)) {
          fs.writeFileSync(filePath, JSON.stringify(list, null, 2), 'utf8');
        }
      }
    } catch {}
  }
}

export function syncPersistedMembers() {
  const freshPersisted = loadPersistedMembers();
  for (const p of freshPersisted) {
    const pNum = String(p.memberNumber || p.id || '').trim().toLowerCase();
    const existingIdx = members.findIndex(
      (m) =>
        m.gymId === p.gymId &&
        (String(m.memberNumber || '').trim().toLowerCase() === pNum ||
          String(m.id || '').trim().toLowerCase() === pNum ||
          m.id === p.id)
    );
    if (existingIdx >= 0) {
      members[existingIdx] = { ...members[existingIdx], ...p };
    } else {
      members.push(p);
    }
  }
  return members;
}

let members = [...INITIAL_MEMBERS];
// Initial load from persistence
syncPersistedMembers();

let attendance = [...INITIAL_ATTENDANCE];
let payments = [...INITIAL_PAYMENTS];

export function registerGym(gym) {
  if (gym && gym.id) {
    gyms[gym.id] = { ...gym };
  }
}

export function getAllMembers() {
  syncPersistedMembers();
  return [...members];
}

export function getGymMembers(gymId) {
  syncPersistedMembers();
  const cleanGymId = (gymId || '').trim().toUpperCase();
  const norm = cleanGymId.replace(/_/g, '-');
  return members.filter((m) => {
    const mGym = (m.gymId || '').trim().toUpperCase();
    return mGym === cleanGymId || mGym.replace(/_/g, '-') === norm;
  });
}

export function findMembersByNumber(rawNumber, gymIdentifier) {
  if (!rawNumber || typeof rawNumber !== 'string') return [];
  syncPersistedMembers();
  const clean = rawNumber.trim().toUpperCase();
  const cleanGymId = gymIdentifier ? String(gymIdentifier).trim().toUpperCase() : null;

  return members.filter((m) => {
    const num = String(m.memberNumber || '').trim().toUpperCase();
    const mid = String(m.memberId || '').trim().toUpperCase();
    const id = String(m.id || '').trim().toUpperCase();
    const strippedId = id.replace(/^MEM_/, '');
    const idMatches = num === clean || mid === clean || id === clean || strippedId === clean;
    if (!idMatches) return false;

    if (cleanGymId) {
      const gym = gyms[m.gymId] || {};
      const gymMatches =
        (m.gymId && m.gymId.toUpperCase() === cleanGymId) ||
        (gym.code && gym.code.toUpperCase() === cleanGymId) ||
        (gym.id && gym.id.toUpperCase() === cleanGymId) ||
        (gym.name && gym.name.toUpperCase().includes(cleanGymId));
      return gymMatches;
    }
    return true;
  });
}

export function getMemberAttendanceLogs(gymId, memberId, memberNumber) {
  return attendance.filter((a) => {
    const gymMatch = !gymId || a.gymId === gymId;
    const memMatch = (memberId && a.memberId === memberId) || (memberNumber && a.memberNumber === memberNumber);
    return gymMatch && memMatch;
  });
}

export function getMemberPaymentLogs(gymId, memberId, memberNumber) {
  return payments.filter((p) => {
    const gymMatch = !gymId || p.gymId === gymId;
    const memMatch = (memberId && p.memberId === memberId) || (memberNumber && p.memberNumber === memberNumber);
    return gymMatch && memMatch;
  });
}

export function addMember(member) {
  return addDemoMember(member);
}

export function addDemoMember(member) {
  if (!member || (!member.memberNumber && !member.id)) return member;
  syncPersistedMembers();
  const memNum = String(member.memberNumber || member.id).trim().toLowerCase();
  const existingIdx = members.findIndex(
    (m) =>
      m.gymId === member.gymId &&
      (String(m.memberNumber || '').trim().toLowerCase() === memNum ||
        String(m.id || '').trim().toLowerCase() === memNum ||
        m.id === member.id)
  );
  if (existingIdx >= 0) {
    members[existingIdx] = { ...members[existingIdx], ...member };
  } else {
    members.push(member);
  }

  // Persist to disk cache across all candidate locations
  const persisted = loadPersistedMembers();
  const pIdx = persisted.findIndex(
    (m) =>
      m.gymId === member.gymId &&
      (String(m.memberNumber || '').trim().toLowerCase() === memNum ||
        String(m.id || '').trim().toLowerCase() === memNum ||
        m.id === member.id)
  );
  if (pIdx >= 0) {
    persisted[pIdx] = { ...persisted[pIdx], ...member };
  } else {
    persisted.push(member);
  }
  savePersistedMembers(persisted);
  return member;
}

export function updateDemoMember(gymId, memberId, updates) {
  syncPersistedMembers();
  const idx = members.findIndex((m) => m.gymId === gymId && (m.id === memberId || m.memberNumber === memberId));
  if (idx >= 0) {
    members[idx] = { ...members[idx], ...updates, updatedAt: new Date().toISOString() };
    const persisted = loadPersistedMembers();
    const pIdx = persisted.findIndex((m) => m.gymId === gymId && (m.id === memberId || m.memberNumber === memberId));
    if (pIdx >= 0) {
      persisted[pIdx] = { ...persisted[pIdx], ...updates, updatedAt: new Date().toISOString() };
      savePersistedMembers(persisted);
    }
    return members[idx];
  }
  return null;
}

export function deleteDemoMember(gymId, memberId) {
  syncPersistedMembers();
  members = members.filter((m) => !(m.gymId === gymId && (m.id === memberId || m.memberNumber === memberId)));
  const persisted = loadPersistedMembers().filter(
    (m) => !(m.gymId === gymId && (m.id === memberId || m.memberNumber === memberId))
  );
  savePersistedMembers(persisted);
}

export function resetMembersForTesting() {
  members = [...INITIAL_MEMBERS];
  const candidates = getPersistenceFileCandidates();
  for (const filePath of candidates) {
    try {
      if (typeof fs !== 'undefined' && fs && typeof fs.existsSync === 'function' && fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch {}
  }
}

