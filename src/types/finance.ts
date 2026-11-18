export type PaymentMethod = 'cash' | 'upi' | 'card' | 'bank_transfer';
export type PaymentStatus = 'paid' | 'pending' | 'refunded';

export interface Payment {
  id: string;
  gymId: string;
  receiptNumber: string; // e.g., REC-YF-2026-0042
  memberId: string;
  memberName: string;
  memberNumber: string;
  membershipId?: string;
  planName?: string;
  amount: number;
  paymentMethod: PaymentMethod;
  status: PaymentStatus;
  transactionReference?: string;
  date: string; // YYYY-MM-DD
  notes?: string;
  recordedBy: string;
  createdAt: string;
}

export type ExpenseCategory =
  | 'rent'
  | 'utilities'
  | 'equipment'
  | 'maintenance'
  | 'salary'
  | 'marketing'
  | 'supplements'
  | 'cleaning'
  | 'insurance'
  | 'other';

export interface Expense {
  id: string;
  gymId: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string; // YYYY-MM-DD
  description?: string;
  reference?: string;
  recordedBy: string;
  createdAt: string;
}

export interface FinancialSummary {
  totalRevenue: number;
  monthlyRevenue: number;
  monthlyExpenses: number;
  netOperatingIncome: number;
  pendingDues: number;
}
