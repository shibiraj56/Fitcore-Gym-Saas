import { Member } from '../types/member';
import { MembershipPlan, MemberMembership } from '../types/membership';
import { AttendanceRecord } from '../types/attendance';
import { Payment, Expense } from '../types/finance';
import { StaffMember } from '../types/staff';
import { Gym } from '../types/gym';
import { WhatsAppNotificationConfig, WhatsAppNotificationRecord } from '../types/notification';
import { getTodayDateStr, calculateEndDate, getNextDayDateStr } from '../utils/formatters';
import {
  calculateDurationMinutes,
  formatTimeInTimezone,
  getDateStringInTimezone,
  getEffectiveAttendanceStatus,
} from '../utils/attendanceUtils';
import {
  DEMO_GYMS,
  INITIAL_MEMBERS,
  INITIAL_PLANS,
  INITIAL_MEMBERSHIPS,
  INITIAL_ATTENDANCE,
  INITIAL_PAYMENTS,
  INITIAL_EXPENSES,
  INITIAL_STAFF,
  INITIAL_WHATSAPP_CONFIGS,
  INITIAL_NOTIFICATIONS,
} from './demoData';

const STORAGE_KEY_PREFIX = 'sr_gym_saas_';

function getStoredItem<T>(key: string, initialData: T): T {
  try {
    if (typeof localStorage === 'undefined') return initialData;
    const item = localStorage.getItem(STORAGE_KEY_PREFIX + key);
    return item ? JSON.parse(item) : initialData;
  } catch {
    return initialData;
  }
}

function setStoredItem<T>(key: string, data: T): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY_PREFIX + key, JSON.stringify(data));
  } catch (e) {
    console.error('Failed to save to localStorage', e);
  }
}

class DemoDataStore {
  private gyms: Gym[] = (() => {
    const stored = getStoredItem<Gym[]>('gyms', DEMO_GYMS);
    return stored.map((g) => {
      const defaultGym = DEMO_GYMS.find((dg) => dg.id === g.id);
      if (defaultGym && !g.logoUrl && defaultGym.logoUrl) {
        return { ...g, logoUrl: defaultGym.logoUrl };
      }
      return g;
    });
  })();
  private members: Member[] = getStoredItem('members', INITIAL_MEMBERS);
  private plans: MembershipPlan[] = getStoredItem('plans', INITIAL_PLANS);
  private memberships: MemberMembership[] = getStoredItem('memberships', INITIAL_MEMBERSHIPS);
  private attendance: AttendanceRecord[] = getStoredItem('attendance', INITIAL_ATTENDANCE);
  private payments: Payment[] = getStoredItem('payments', INITIAL_PAYMENTS);
  private expenses: Expense[] = getStoredItem('expenses', INITIAL_EXPENSES);
  private staff: StaffMember[] = getStoredItem('staff', INITIAL_STAFF);
  private whatsappConfigs: Record<string, WhatsAppNotificationConfig> = getStoredItem(
    'whatsapp_configs',
    INITIAL_WHATSAPP_CONFIGS
  );
  private notifications: WhatsAppNotificationRecord[] = getStoredItem(
    'notifications',
    INITIAL_NOTIFICATIONS
  );

  // GYMS
  getGym(gymId: string): Gym | undefined {
    this.gyms = getStoredItem<Gym[]>('gyms', this.gyms);
    const normalized = gymId.replace(/_/g, '-');
    return this.gyms.find(
      (g) => g.id === gymId || g.id === normalized || (g.name && g.name.toLowerCase() === gymId.toLowerCase())
    );
  }

  getAllGyms(): Gym[] {
    this.gyms = getStoredItem<Gym[]>('gyms', this.gyms);
    return [...this.gyms];
  }

  updateGym(gymId: string, updates: Partial<Gym>, operatorRole?: string): Gym {
    if (operatorRole === 'trainer') {
      throw new Error('403 Forbidden: Trainers are not permitted to update gym settings.');
    }
    this.gyms = getStoredItem<Gym[]>('gyms', this.gyms);
    const normalized = gymId.replace(/_/g, '-');
    const existingIndex = this.gyms.findIndex(
      (g) => g.id === gymId || g.id === normalized || (g.name && g.name.toLowerCase() === gymId.toLowerCase())
    );

    if (existingIndex >= 0) {
      this.gyms[existingIndex] = {
        ...this.gyms[existingIndex],
        ...updates,
        updatedAt: new Date().toISOString(),
      };
    } else {
      // Upsert new gym record so any gym ID (custom tenant like 'SR Fitness') is never lost or causes a crash
      const newGym: Gym = {
        id: gymId,
        name: updates.name || gymId,
        code: (updates.code || gymId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4) || 'GYM').toUpperCase(),
        address: updates.address || '',
        city: updates.city || '',
        state: updates.state || '',
        pincode: updates.pincode || '',
        phone: updates.phone || '',
        email: updates.email || '',
        currency: updates.currency || 'INR',
        currencySymbol: updates.currencySymbol || '₹',
        receiptPrefix: updates.receiptPrefix || 'REC',
        memberPrefix: updates.memberPrefix || 'MEM',
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ...updates,
      };
      this.gyms.push(newGym);
    }

    setStoredItem('gyms', this.gyms);
    const updated = this.getGym(gymId);
    return updated || ({ id: gymId, name: updates.name || gymId, ...updates } as Gym);
  }

  // MEMBERS
  getMembers(gymId: string): Member[] {
    this.members = getStoredItem<Member[]>('members', this.members);
    const norm = gymId.replace(/_/g, '-');
    return this.members.filter((m) => {
      const mNorm = (m.gymId || '').replace(/_/g, '-');
      return m.gymId === gymId || mNorm === norm;
    });
  }

  getAllMembers(): Member[] {
    this.members = getStoredItem<Member[]>('members', this.members);
    return [...this.members];
  }

  getMember(gymId: string, memberId: string): Member | undefined {
    this.members = getStoredItem<Member[]>('members', this.members);
    const norm = gymId.replace(/_/g, '-');
    return this.members.find((m) => {
      const mNorm = (m.gymId || '').replace(/_/g, '-');
      return (m.gymId === gymId || mNorm === norm) && m.id === memberId;
    });
  }

  addMember(gymId: string, memberData: Omit<Member, 'id' | 'gymId' | 'createdAt'> & { memberNumber: string }): Member {
    const rawMemberNumber = memberData.memberNumber?.trim();
    if (!rawMemberNumber) {
      throw new Error('Member ID is required.');
    }

    this.members = getStoredItem<Member[]>('members', this.members);

    // Tenant-scoped duplicate check within the current gym (normalizing gymId variants)
    const norm = gymId.replace(/_/g, '-');
    const duplicate = this.members.find(
      (m) => (m.gymId === gymId && m.memberNumber.trim().toLowerCase() === rawMemberNumber.toLowerCase()) ||
             (((m.gymId || '').replace(/_/g, '-') === norm) && m.memberNumber.trim().toLowerCase() === rawMemberNumber.toLowerCase())
    );
    if (duplicate) {
      throw new Error(`A member with ID "${rawMemberNumber}" already exists in this gym.`);
    }

    const today = getTodayDateStr();
    const cleanJoinDate = memberData.joinDate ? String(memberData.joinDate).trim().split('T')[0] : today;
    if (cleanJoinDate > today) {
      throw new Error('Joining date cannot be in the future.');
    }

    const sanitizedKey = encodeURIComponent(rawMemberNumber.toUpperCase()).replace(/%/g, '_');
    const newMember: Member = {
      ...memberData,
      joinDate: cleanJoinDate,
      id: `mem_${sanitizedKey}`,
      gymId,
      memberNumber: rawMemberNumber, // Preserved exact user input
      createdAt: new Date().toISOString(),
    };

    this.members = [newMember, ...this.members];
    setStoredItem('members', this.members);

    // Optional background sync with dev server in browser mode
    try {
      if (typeof window !== 'undefined' && typeof fetch === 'function') {
        fetch('/api/portal/sync-demo-member', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newMember),
        }).catch(() => {});
      }
    } catch {}

    return newMember;
  }

  updateMember(gymId: string, memberId: string, updates: Partial<Member>): Member {
    if (updates.joinDate !== undefined) {
      const today = getTodayDateStr();
      const cleanJoinDate = String(updates.joinDate).trim().split('T')[0];
      if (!cleanJoinDate) {
        throw new Error('Joining date is required.');
      }
      if (cleanJoinDate > today) {
        throw new Error('Joining date cannot be in the future.');
      }
      updates = { ...updates, joinDate: cleanJoinDate };
    }

    const safeUpdates = { ...updates };
    delete safeUpdates.id;
    delete safeUpdates.gymId;
    delete safeUpdates.memberNumber; // Locked: never allow changing memberNumber on existing members
    delete safeUpdates.createdAt;

    this.members = this.members.map((m) =>
      m.gymId === gymId && m.id === memberId
        ? { ...m, ...safeUpdates, updatedAt: new Date().toISOString() }
        : m
    );
    setStoredItem('members', this.members);
    const updated = this.getMember(gymId, memberId);
    if (!updated) throw new Error('Member not found');

    // Optional background sync with dev server in browser mode
    try {
      if (typeof window !== 'undefined' && typeof fetch === 'function') {
        fetch('/api/portal/sync-demo-member', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updated),
        }).catch(() => {});
      }
    } catch {}

    return updated;
  }

  deleteMember(gymId: string, memberId: string): void {
    const existing = this.getMember(gymId, memberId);
    this.members = this.members.filter((m) => !(m.gymId === gymId && m.id === memberId));
    setStoredItem('members', this.members);

    // Optional background sync with dev server in browser mode
    try {
      if (typeof window !== 'undefined' && typeof fetch === 'function' && existing) {
        fetch('/api/portal/sync-demo-member', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...existing, deleted: true }),
        }).catch(() => {});
      }
    } catch {}
  }

  // PLANS
  getPlans(gymId: string): MembershipPlan[] {
    return this.plans.filter((p) => p.gymId === gymId);
  }

  getPlan(gymId: string, planId: string): MembershipPlan | undefined {
    return this.plans.find((p) => p.gymId === gymId && p.id === planId);
  }

  addPlan(gymId: string, planData: Omit<MembershipPlan, 'id' | 'gymId' | 'createdAt'>): MembershipPlan {
    const newPlan: MembershipPlan = {
      ...planData,
      id: `plan-${Date.now()}`,
      gymId,
      createdAt: new Date().toISOString(),
    };
    this.plans = [...this.plans, newPlan];
    setStoredItem('plans', this.plans);
    return newPlan;
  }

  updatePlan(gymId: string, planId: string, updates: Partial<MembershipPlan>): MembershipPlan {
    this.plans = this.plans.map((p) =>
      p.gymId === gymId && p.id === planId ? { ...p, ...updates, updatedAt: new Date().toISOString() } : p
    );
    setStoredItem('plans', this.plans);
    const updated = this.plans.find((p) => p.gymId === gymId && p.id === planId);
    if (!updated) throw new Error('Plan not found');
    return updated;
  }

  // MEMBERSHIPS
  getMemberships(gymId: string): MemberMembership[] {
    const cleanGymId = (gymId || '').trim();
    return this.memberships.filter((m) => m.gymId === cleanGymId);
  }

  assignMembership(
    gymId: string,
    data: Omit<MemberMembership, 'id' | 'gymId' | 'createdAt'>
  ): MemberMembership {
    const cleanGymId = (gymId || '').trim();
    // Idempotency guard: prevent duplicate identical memberships
    const existing = this.memberships.find(
      (m) =>
        m.gymId === cleanGymId &&
        m.memberId === data.memberId &&
        m.planId === data.planId &&
        m.startDate === data.startDate &&
        m.status !== 'cancelled'
    );
    if (existing) {
      return existing;
    }

    // Carry Forward / Extend Logic:
    // Check if the member already has active subscription(s) in this gym
    const todayStr = getTodayDateStr();
    const activeMemberships = this.memberships.filter(
      (m) => m.gymId === cleanGymId && m.memberId === data.memberId && m.status === 'active'
    );
    const currentActive = activeMemberships.sort((a, b) => (b.endDate || '').localeCompare(a.endDate || ''))[0];

    let effectiveStartDate = data.startDate;
    let effectiveEndDate = data.endDate;

    if (currentActive && currentActive.endDate && currentActive.endDate >= todayStr) {
      // Member has remaining days on current active plan! Carry forward by starting day after current expiry
      const nextDayStr = getNextDayDateStr(currentActive.endDate);
      if (!data.startDate || data.startDate <= currentActive.endDate) {
        effectiveStartDate = nextDayStr;
        // Recalculate end date based on duration
        const plan = this.getPlan(cleanGymId, data.planId);
        const duration = plan?.durationDays || 30;
        effectiveEndDate = calculateEndDate(effectiveStartDate, duration);
      }
    }

    // Transition/Archive prior active plan(s) to 'renewed' or 'superseded'
    if (activeMemberships.length > 0) {
      const transitionStatus = currentActive?.planId === data.planId ? 'renewed' : 'superseded';
      for (const oldMbr of activeMemberships) {
        this.updateMembership(cleanGymId, oldMbr.id, { status: transitionStatus });
      }
    }

    const newMbr: MemberMembership = {
      ...data,
      startDate: effectiveStartDate,
      endDate: effectiveEndDate,
      id: `mbr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      gymId: cleanGymId,
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    this.memberships = [newMbr, ...this.memberships];
    setStoredItem('memberships', this.memberships);

    // Also update member's active plan & status
    this.updateMember(cleanGymId, data.memberId, {
      activePlanId: data.planId,
      activePlanName: data.planName,
      planExpiryDate: effectiveEndDate,
      status: 'active',
    });

    return newMbr;
  }

  collectPayment(
    gymId: string,
    params: {
      membershipId: string;
      amount: number;
      paymentMethod: any;
      date?: string;
      notes?: string;
      transactionReference?: string;
      recordedBy?: string;
    }
  ): { membership: MemberMembership; payment: Payment } {
    const cleanGymId = (gymId || '').trim();
    const target = this.memberships.find((m) => m.gymId === cleanGymId && m.id === params.membershipId);
    if (!target) {
      throw new Error(`Membership "${params.membershipId}" not found in gym "${cleanGymId}".`);
    }

    const numAmount = Number(params.amount);
    const newPaid = (target.paidAmount || 0) + numAmount;
    const isPaid = newPaid >= target.price;
    const paymentStatus: 'paid' | 'partial' | 'unpaid' = isPaid ? 'paid' : newPaid > 0 ? 'partial' : 'unpaid';

    // 1. Update the membership
    const updatedMbr = this.updateMembership(cleanGymId, target.id, {
      paidAmount: newPaid,
      paymentStatus,
    });

    // 2. Add payment record to Payments table
    const payment = this.addPayment(cleanGymId, {
      memberId: target.memberId,
      memberName: target.memberName,
      memberNumber: target.memberNumber,
      membershipId: target.id,
      planName: target.planName,
      amount: numAmount,
      paymentMethod: params.paymentMethod || 'upi',
      status: 'paid',
      date: params.date || getTodayDateStr(),
      notes: params.notes || `Bill collection for ${target.planName}`,
      transactionReference:
        params.transactionReference ||
        `${String(params.paymentMethod || 'UPI').toUpperCase()}-COLLECT-${Date.now().toString().slice(-6)}`,
      recordedBy: params.recordedBy || 'Front Desk',
    });

    return { membership: updatedMbr, payment };
  }

  updateMembership(
    gymId: string,
    membershipId: string,
    updates: Partial<MemberMembership>
  ): MemberMembership {
    const cleanGymId = (gymId || '').trim();
    const idx = this.memberships.findIndex((m) => m.gymId === cleanGymId && m.id === membershipId);
    if (idx === -1) {
      throw new Error(`Membership "${membershipId}" not found in gym "${cleanGymId}".`);
    }

    const safeUpdates = { ...updates };
    delete (safeUpdates as any).id;
    delete (safeUpdates as any).gymId;
    delete (safeUpdates as any).createdAt;

    const updated: MemberMembership = {
      ...this.memberships[idx],
      ...safeUpdates,
    };
    this.memberships[idx] = updated;
    setStoredItem('memberships', this.memberships);
    return updated;
  }

  // ATTENDANCE
  getAttendance(gymId: string, date?: string): AttendanceRecord[] {
    this.attendance = getStoredItem('attendance', this.attendance);
    return this.attendance.filter((a) => {
      const matchGym = a.gymId === gymId;
      if (!date) return matchGym;
      return matchGym && a.date === date;
    });
  }

  getActiveAttendanceSession(gymId: string, memberId: string, timeZone?: string): AttendanceRecord | null {
    this.attendance = getStoredItem('attendance', this.attendance);
    const today = getDateStringInTimezone(new Date(), timeZone);
    return (
      this.attendance.find(
        (a) =>
          a.gymId === gymId &&
          a.memberId === memberId &&
          getEffectiveAttendanceStatus(a, today) === 'checked_in'
      ) || null
    );
  }

  checkIn(gymId: string, memberId: string, checkedInBy: string, timeZone?: string): AttendanceRecord {
    const member = this.getMember(gymId, memberId);
    if (!member) throw new Error('Member not found');

    this.attendance = getStoredItem('attendance', this.attendance);
    const nowIso = new Date().toISOString();
    const today = getDateStringInTimezone(nowIso, timeZone);

    // Enforce one active session per member per gym
    const activeSession = this.attendance.find(
      (a) =>
        a.gymId === gymId &&
        a.memberId === memberId &&
        getEffectiveAttendanceStatus(a, today) === 'checked_in'
    );
    if (activeSession) {
      throw new Error(
        `${member.fullName} is already checked in (since ${formatTimeInTimezone(activeSession.checkInTime, timeZone)}). Please check out first.`
      );
    }

    const newRecord: AttendanceRecord = {
      id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      gymId,
      memberId,
      memberName: member.fullName,
      memberNumber: member.memberNumber,
      checkInTime: nowIso,
      status: 'checked_in',
      date: today,
      membershipStatus: member.status,
      checkedInBy,
      updatedAt: nowIso,
    };

    this.attendance = [newRecord, ...this.attendance];
    setStoredItem('attendance', this.attendance);
    return newRecord;
  }

  checkOut(gymId: string, memberId: string, checkedOutBy: string, attendanceId?: string, timeZone?: string): AttendanceRecord {
    this.attendance = getStoredItem('attendance', this.attendance);
    const today = getDateStringInTimezone(new Date(), timeZone);

    const idx = this.attendance.findIndex((a) => {
      if (a.gymId !== gymId || a.memberId !== memberId) return false;
      if (attendanceId) return a.id === attendanceId;
      return getEffectiveAttendanceStatus(a, today) === 'checked_in';
    });

    if (idx === -1) {
      throw new Error('No active check-in session found for this member.');
    }

    const existing = this.attendance[idx];
    if (getEffectiveAttendanceStatus(existing, today) === 'checked_out') {
      throw new Error('Member has already checked out of this session.');
    }

    const checkOutTime = new Date().toISOString();
    const durationMinutes = calculateDurationMinutes(existing.checkInTime, checkOutTime);

    const updated: AttendanceRecord = {
      ...existing,
      checkOutTime,
      durationMinutes,
      status: 'checked_out',
      checkedOutBy,
      updatedAt: checkOutTime,
    };

    this.attendance[idx] = updated;
    setStoredItem('attendance', this.attendance);
    return updated;
  }

  // PAYMENTS
  getPayments(gymId: string): Payment[] {
    this.payments = getStoredItem('payments', this.payments);
    const todayStr = getTodayDateStr();
    let hasCorrections = false;

    // Sanitize any existing payment records where date was incorrectly set in the future
    const normalizedList = this.payments.map((p) => {
      if (p.date && p.date > todayStr) {
        hasCorrections = true;
        const validDate = p.createdAt ? p.createdAt.split('T')[0] : todayStr;
        return {
          ...p,
          date: validDate <= todayStr ? validDate : todayStr,
        };
      }
      return p;
    });

    if (hasCorrections) {
      this.payments = normalizedList;
      setStoredItem('payments', this.payments);
    }

    const norm = gymId.replace(/_/g, '-');
    return this.payments.filter((p) => {
      const pNorm = (p.gymId || '').replace(/_/g, '-');
      return p.gymId === gymId || pNorm === norm;
    });
  }

  addPayment(gymId: string, data: Omit<Payment, 'id' | 'gymId' | 'receiptNumber' | 'createdAt'>): Payment {
    if (!gymId || typeof gymId !== 'string' || !gymId.trim()) {
      throw new Error('Gym tenant ID is required to record a payment.');
    }
    const cleanGymId = gymId.trim();

    const numAmount = Number(data.amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      throw new Error(`Invalid payment amount: "${data.amount}". Amount must be a positive number greater than 0.`);
    }

    if (!data.memberId || typeof data.memberId !== 'string' || !data.memberId.trim()) {
      throw new Error('Member ID is required to record a payment.');
    }

    const member = this.getMember(cleanGymId, data.memberId.trim());
    if (!member) {
      throw new Error(`Cross-tenant violation: Member "${data.memberId}" does not belong to gym tenant "${cleanGymId}".`);
    }

    const gym = this.getGym(cleanGymId);
    const prefix = gym?.receiptPrefix || 'REC';
    const gymPayments = this.getPayments(cleanGymId);

    // Duplicate submission idempotency check
    const txRef = data.transactionReference?.trim().toLowerCase();
    if (txRef) {
      const existing = gymPayments.find(
        (p) =>
          p.transactionReference &&
          p.transactionReference.trim().toLowerCase() === txRef
      );
      if (existing) {
        return existing;
      }
    }

    const seq = String(gymPayments.length + 1).padStart(4, '0');
    const year = new Date().getFullYear();
    const receiptNumber = `${prefix}-${year}-${seq}`;

    // Clean undefined fields
    const cleanData: Record<string, any> = { ...data };
    for (const [k, v] of Object.entries(cleanData)) {
      if (v === undefined || v === null || (typeof v === 'string' && v.trim() === '')) {
        if (['notes', 'transactionReference', 'planName', 'membershipId'].includes(k)) {
          delete cleanData[k];
        }
      }
    }

    // Membership Linkage & Lifecycle Synchronization
    const existingMbrs = this.memberships.filter(
      (m) => m.gymId === cleanGymId && m.memberId === member.id && m.status !== 'cancelled'
    );

    if (cleanData.membershipId) {
      const target = this.memberships.find((m) => m.gymId === cleanGymId && m.id === cleanData.membershipId);
      if (target) {
        const newPaid = (target.paidAmount || 0) + numAmount;
        const status = newPaid >= target.price ? 'paid' : (newPaid > 0 ? 'partial' : 'unpaid');
        this.updateMembership(cleanGymId, target.id, { paidAmount: newPaid, paymentStatus: status });
      }
    } else if (existingMbrs.length > 0) {
      // Pick existing unpaid or latest membership; do NOT create duplicate
      const target = existingMbrs.find((m) => m.paymentStatus !== 'paid') || existingMbrs[0];
      cleanData.membershipId = target.id;
      if (!cleanData.planName && target.planName) {
        cleanData.planName = target.planName;
      }
      const newPaid = (target.paidAmount || 0) + numAmount;
      const status = newPaid >= target.price ? 'paid' : (newPaid > 0 ? 'partial' : 'unpaid');
      this.updateMembership(cleanGymId, target.id, { paidAmount: newPaid, paymentStatus: status });
    } else if (member.activePlanId || cleanData.planName) {
      // Member has assigned plan but no membership record: safely create and link it
      const startDate = cleanData.date || new Date().toISOString().split('T')[0];
      const endDate = member.planExpiryDate || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];
      const planName = cleanData.planName || member.activePlanName || 'Standard Package';
      const planId = member.activePlanId || 'plan-standard';
      const createdMbr = this.assignMembership(cleanGymId, {
        memberId: member.id,
        memberName: member.fullName,
        memberNumber: member.memberNumber,
        planId,
        planName,
        startDate,
        endDate,
        price: numAmount,
        paidAmount: numAmount,
        status: 'active',
        paymentStatus: 'paid',
      });
      cleanData.membershipId = createdMbr.id;
    }

    const newPayment: Payment = {
      ...cleanData,
      amount: numAmount,
      memberId: data.memberId.trim(),
      id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      gymId: cleanGymId,
      receiptNumber,
      createdAt: new Date().toISOString(),
    } as Payment;

    this.payments = [newPayment, ...this.payments];
    setStoredItem('payments', this.payments);
    return newPayment;
  }

  // EXPENSES
  getExpenses(gymId: string, operatorRole?: string): Expense[] {
    if (operatorRole === 'trainer') {
      throw new Error('403 Forbidden: Trainers are not permitted to access operating expenses.');
    }
    return this.expenses.filter((e) => e.gymId === gymId);
  }

  addExpense(gymId: string, data: Omit<Expense, 'id' | 'gymId' | 'createdAt'>, operatorRole?: string): Expense {
    if (operatorRole === 'trainer') {
      throw new Error('403 Forbidden: Trainers are not permitted to record operating expenses.');
    }
    const newExpense: Expense = {
      ...data,
      id: `exp-${Date.now()}`,
      gymId,
      createdAt: new Date().toISOString(),
    };
    this.expenses = [newExpense, ...this.expenses];
    setStoredItem('expenses', this.expenses);
    return newExpense;
  }

  // STAFF
  getStaff(gymId: string, operatorRole?: string): StaffMember[] {
    if (operatorRole === 'trainer') {
      throw new Error('403 Forbidden: Trainers are not permitted to access staff records.');
    }
    return this.staff.filter((s) => s.gymId === gymId);
  }

  addStaff(gymId: string, data: Omit<StaffMember, 'id' | 'gymId'>, operatorRole?: string): StaffMember {
    if (operatorRole === 'trainer') {
      throw new Error('403 Forbidden: Trainers are not permitted to add staff records.');
    }
    const newStaff: StaffMember = {
      ...data,
      id: `stf-${Date.now()}`,
      gymId,
    };
    this.staff = [...this.staff, newStaff];
    setStoredItem('staff', this.staff);
    return newStaff;
  }

  updateStaff(gymId: string, staffId: string, updates: Partial<StaffMember>, operatorRole?: string): StaffMember {
    if (operatorRole === 'trainer') {
      throw new Error('403 Forbidden: Trainers are not permitted to update staff records.');
    }
    this.staff = this.staff.map((s) => (s.gymId === gymId && s.id === staffId ? { ...s, ...updates } : s));
    setStoredItem('staff', this.staff);
    const updated = this.staff.find((s) => s.gymId === gymId && s.id === staffId);
    if (!updated) throw new Error('Staff not found');
    return updated;
  }

  // WHATSAPP NOTIFICATIONS
  getWhatsAppConfig(gymId: string): WhatsAppNotificationConfig {
    const normalized = gymId.replace(/_/g, '-');
    return (
      this.whatsappConfigs[gymId] ||
      this.whatsappConfigs[normalized] || {
        gymId,
        isEnabled: false,
        renewalRemindersEnabled: true,
        paymentRemindersEnabled: true,
        provider: 'mock_test_mode',
        schedule: {
          daysBeforeExpiry: [7, 3, 1],
          onExpiry: true,
          overdueDays: [3, 7],
          paymentDaysBeforeDue: [3, 1],
          onPaymentDue: true,
          paymentOverdueDays: [3, 7],
        },
        quietHours: { enabled: true, start: '21:00', end: '08:00' },
        timezone: 'Asia/Kolkata',
        isVerified: false,
      }
    );
  }

  saveWhatsAppConfig(gymId: string, updates: Partial<WhatsAppNotificationConfig>): WhatsAppNotificationConfig {
    const existing = this.getWhatsAppConfig(gymId);
    const updated: WhatsAppNotificationConfig = {
      ...existing,
      ...updates,
      gymId,
      updatedAt: new Date().toISOString(),
    };
    this.whatsappConfigs = { ...this.whatsappConfigs, [gymId]: updated };
    setStoredItem('whatsapp_configs', this.whatsappConfigs);
    return updated;
  }

  getNotifications(gymId: string): WhatsAppNotificationRecord[] {
    const normalized = gymId.replace(/_/g, '-');
    return this.notifications.filter((n) => n.gymId === gymId || n.gymId === normalized);
  }

  addNotification(
    gymId: string,
    record: Omit<WhatsAppNotificationRecord, 'id' | 'gymId' | 'createdAt'>
  ): WhatsAppNotificationRecord {
    const newNotif: WhatsAppNotificationRecord = {
      ...record,
      id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      gymId,
      createdAt: new Date().toISOString(),
    };
    this.notifications = [newNotif, ...this.notifications];
    setStoredItem('notifications', this.notifications);
    return newNotif;
  }

  updateNotification(
    gymId: string,
    notificationId: string,
    updates: Partial<WhatsAppNotificationRecord>
  ): WhatsAppNotificationRecord {
    this.notifications = this.notifications.map((n) =>
      n.id === notificationId ? { ...n, ...updates } : n
    );
    setStoredItem('notifications', this.notifications);
    const updated = this.notifications.find((n) => n.id === notificationId);
    if (!updated) throw new Error('Notification record not found');
    return updated;
  }

  toggleMemberOptOut(gymId: string, memberId: string, optOut: boolean): Member {
    return this.updateMember(gymId, memberId, {
      whatsappOptOut: optOut,
      whatsappOptOutDate: optOut ? new Date().toISOString() : undefined,
    });
  }

  // RESET
  resetAll(): void {
    localStorage.clear();
    this.gyms = DEMO_GYMS;
    this.members = INITIAL_MEMBERS;
    this.plans = INITIAL_PLANS;
    this.memberships = INITIAL_MEMBERSHIPS;
    this.attendance = INITIAL_ATTENDANCE;
    this.payments = INITIAL_PAYMENTS;
    this.expenses = INITIAL_EXPENSES;
    this.staff = INITIAL_STAFF;
    this.whatsappConfigs = INITIAL_WHATSAPP_CONFIGS;
    this.notifications = INITIAL_NOTIFICATIONS;
  }
}

export const demoStore = new DemoDataStore();
