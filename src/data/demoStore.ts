import { Member } from '../types/member';
import { MembershipPlan, MemberMembership } from '../types/membership';
import { AttendanceRecord } from '../types/attendance';
import { Payment, Expense } from '../types/finance';
import { StaffMember } from '../types/staff';
import { Gym } from '../types/gym';
import {
  DEMO_GYMS,
  INITIAL_MEMBERS,
  INITIAL_PLANS,
  INITIAL_MEMBERSHIPS,
  INITIAL_ATTENDANCE,
  INITIAL_PAYMENTS,
  INITIAL_EXPENSES,
  INITIAL_STAFF,
} from './demoData';

const STORAGE_KEY_PREFIX = 'sr_gym_saas_';

function getStoredItem<T>(key: string, initialData: T): T {
  try {
    const item = localStorage.getItem(STORAGE_KEY_PREFIX + key);
    return item ? JSON.parse(item) : initialData;
  } catch {
    return initialData;
  }
}

function setStoredItem<T>(key: string, data: T): void {
  try {
    localStorage.setItem(STORAGE_KEY_PREFIX + key, JSON.stringify(data));
  } catch (e) {
    console.error('Failed to save to localStorage', e);
  }
}

class DemoDataStore {
  private gyms: Gym[] = getStoredItem('gyms', DEMO_GYMS);
  private members: Member[] = getStoredItem('members', INITIAL_MEMBERS);
  private plans: MembershipPlan[] = getStoredItem('plans', INITIAL_PLANS);
  private memberships: MemberMembership[] = getStoredItem('memberships', INITIAL_MEMBERSHIPS);
  private attendance: AttendanceRecord[] = getStoredItem('attendance', INITIAL_ATTENDANCE);
  private payments: Payment[] = getStoredItem('payments', INITIAL_PAYMENTS);
  private expenses: Expense[] = getStoredItem('expenses', INITIAL_EXPENSES);
  private staff: StaffMember[] = getStoredItem('staff', INITIAL_STAFF);

  // GYMS
  getGym(gymId: string): Gym | undefined {
    const normalized = gymId.replace(/_/g, '-');
    return this.gyms.find((g) => g.id === gymId || g.id === normalized);
  }

  getAllGyms(): Gym[] {
    return [...this.gyms];
  }

  updateGym(gymId: string, updates: Partial<Gym>): Gym {
    this.gyms = this.gyms.map((g) => (g.id === gymId ? { ...g, ...updates, updatedAt: new Date().toISOString() } : g));
    setStoredItem('gyms', this.gyms);
    const updated = this.getGym(gymId);
    if (!updated) throw new Error('Gym not found');
    return updated;
  }

  // MEMBERS
  getMembers(gymId: string): Member[] {
    return this.members.filter((m) => m.gymId === gymId);
  }

  getMember(gymId: string, memberId: string): Member | undefined {
    return this.members.find((m) => m.gymId === gymId && m.id === memberId);
  }

  addMember(gymId: string, memberData: Omit<Member, 'id' | 'gymId' | 'memberNumber' | 'createdAt'>): Member {
    const gym = this.getGym(gymId);
    const prefix = gym?.memberPrefix || 'MEM';
    const gymMembers = this.getMembers(gymId);
    const nextSeq = 1000 + gymMembers.length + 1;
    const memberNumber = `${prefix}-${nextSeq}`;

    const newMember: Member = {
      ...memberData,
      id: `mem-${Date.now()}`,
      gymId,
      memberNumber,
      createdAt: new Date().toISOString(),
    };

    this.members = [newMember, ...this.members];
    setStoredItem('members', this.members);
    return newMember;
  }

  updateMember(gymId: string, memberId: string, updates: Partial<Member>): Member {
    this.members = this.members.map((m) =>
      m.gymId === gymId && m.id === memberId
        ? { ...m, ...updates, updatedAt: new Date().toISOString() }
        : m
    );
    setStoredItem('members', this.members);
    const updated = this.getMember(gymId, memberId);
    if (!updated) throw new Error('Member not found');
    return updated;
  }

  deleteMember(gymId: string, memberId: string): void {
    this.members = this.members.filter((m) => !(m.gymId === gymId && m.id === memberId));
    setStoredItem('members', this.members);
  }

  // PLANS
  getPlans(gymId: string): MembershipPlan[] {
    return this.plans.filter((p) => p.gymId === gymId);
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
    return this.memberships.filter((m) => m.gymId === gymId);
  }

  assignMembership(
    gymId: string,
    data: Omit<MemberMembership, 'id' | 'gymId' | 'createdAt'>
  ): MemberMembership {
    const newMbr: MemberMembership = {
      ...data,
      id: `mbr-${Date.now()}`,
      gymId,
      createdAt: new Date().toISOString(),
    };
    this.memberships = [newMbr, ...this.memberships];
    setStoredItem('memberships', this.memberships);

    // Also update member's active plan & status
    this.updateMember(gymId, data.memberId, {
      activePlanId: data.planId,
      activePlanName: data.planName,
      planExpiryDate: data.endDate,
      status: 'active',
    });

    return newMbr;
  }

  // ATTENDANCE
  getAttendance(gymId: string, date?: string): AttendanceRecord[] {
    return this.attendance.filter((a) => {
      const matchGym = a.gymId === gymId;
      if (!date) return matchGym;
      return matchGym && a.date === date;
    });
  }

  checkIn(gymId: string, memberId: string, checkedInBy: string): AttendanceRecord {
    const member = this.getMember(gymId, memberId);
    if (!member) throw new Error('Member not found');

    const today = new Date().toISOString().split('T')[0];
    // Check if already checked in today
    const alreadyCheckedIn = this.attendance.find(
      (a) => a.gymId === gymId && a.memberId === memberId && a.date === today
    );
    if (alreadyCheckedIn) {
      throw new Error(`${member.fullName} has already checked in today at ${alreadyCheckedIn.checkInTime.split('T')[1]?.slice(0, 5) || 'earlier'}.`);
    }

    const newRecord: AttendanceRecord = {
      id: `att-${Date.now()}`,
      gymId,
      memberId,
      memberName: member.fullName,
      memberNumber: member.memberNumber,
      checkInTime: new Date().toISOString(),
      date: today,
      membershipStatus: member.status,
      checkedInBy,
    };

    this.attendance = [newRecord, ...this.attendance];
    setStoredItem('attendance', this.attendance);
    return newRecord;
  }

  // PAYMENTS
  getPayments(gymId: string): Payment[] {
    return this.payments.filter((p) => p.gymId === gymId);
  }

  addPayment(gymId: string, data: Omit<Payment, 'id' | 'gymId' | 'receiptNumber' | 'createdAt'>): Payment {
    const gym = this.getGym(gymId);
    const prefix = gym?.receiptPrefix || 'REC';
    const gymPayments = this.getPayments(gymId);
    const seq = String(gymPayments.length + 1).padStart(4, '0');
    const year = new Date().getFullYear();
    const receiptNumber = `${prefix}-${year}-${seq}`;

    const newPayment: Payment = {
      ...data,
      id: `pay-${Date.now()}`,
      gymId,
      receiptNumber,
      createdAt: new Date().toISOString(),
    };

    this.payments = [newPayment, ...this.payments];
    setStoredItem('payments', this.payments);
    return newPayment;
  }

  // EXPENSES
  getExpenses(gymId: string): Expense[] {
    return this.expenses.filter((e) => e.gymId === gymId);
  }

  addExpense(gymId: string, data: Omit<Expense, 'id' | 'gymId' | 'createdAt'>): Expense {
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
  getStaff(gymId: string): StaffMember[] {
    return this.staff.filter((s) => s.gymId === gymId);
  }

  addStaff(gymId: string, data: Omit<StaffMember, 'id' | 'gymId'>): StaffMember {
    const newStaff: StaffMember = {
      ...data,
      id: `stf-${Date.now()}`,
      gymId,
    };
    this.staff = [...this.staff, newStaff];
    setStoredItem('staff', this.staff);
    return newStaff;
  }

  updateStaff(gymId: string, staffId: string, updates: Partial<StaffMember>): StaffMember {
    this.staff = this.staff.map((s) => (s.gymId === gymId && s.id === staffId ? { ...s, ...updates } : s));
    setStoredItem('staff', this.staff);
    const updated = this.staff.find((s) => s.gymId === gymId && s.id === staffId);
    if (!updated) throw new Error('Staff not found');
    return updated;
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
  }
}

export const demoStore = new DemoDataStore();
