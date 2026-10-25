import React, { useState, useEffect } from 'react';
import { TrendingDown, Plus, Search, Tag, DollarSign, Wallet } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { expenseService } from '../../services/expenseService';
import { paymentService } from '../../services/paymentService';
import { Expense, ExpenseCategory } from '../../types/finance';
import { Table, Column } from '../../components/common/Table';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { RecordExpenseModal } from './RecordExpenseModal';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDate } from '../../utils/formatters';

export const ExpensesList: React.FC = () => {
  const { currentGym, userProfile } = useAuth();
  const { success, error } = useToast();

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [isRecordOpen, setIsRecordOpen] = useState(false);

  const gymId = currentGym?.id || 'young-fitness';

  const fetchData = async () => {
    setLoading(true);
    try {
      const [expList, payList] = await Promise.all([
        expenseService.getExpenses(gymId),
        paymentService.getPayments(gymId),
      ]);
      setExpenses(expList);
      const rev = payList.reduce((sum, p) => (p.status === 'paid' ? sum + p.amount : sum), 0);
      setTotalRevenue(rev);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [gymId]);

  const handleAddExpense = async (data: any) => {
    try {
      await expenseService.addExpense(gymId, {
        ...data,
        recordedBy: userProfile?.displayName || 'Finance Lead',
      });
      success('Expense Logged', `Recorded ${formatCurrency(data.amount)} for ${data.title}.`);
      fetchData();
    } catch (err) {
      error('Failed', 'Could not record expense.');
    }
  };

  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const netOperatingBalance = totalRevenue - totalExpenses;

  const filteredExpenses = expenses.filter((e) => {
    if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
    return true;
  });

  const columns: Column<Expense>[] = [
    {
      key: 'title',
      header: 'Expense Item',
      render: (e) => (
        <div>
          <p className="font-semibold text-navy-900 leading-tight">{e.title}</p>
          {e.description && (
            <p className="text-[11px] text-navy-500 mt-0.5 max-w-sm truncate">{e.description}</p>
          )}
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (e) => (
        <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize bg-surface-bg border border-surface-border text-navy-700">
          {e.category}
        </span>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (e) => (
        <span className="font-bold text-navy-900 text-xs">{formatCurrency(e.amount)}</span>
      ),
    },
    {
      key: 'reference',
      header: 'Reference #',
      render: (e) => (
        <span className="font-mono text-xs text-navy-600">{e.reference || '—'}</span>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      render: (e) => <span className="text-xs text-navy-600">{formatDate(e.date)}</span>,
    },
    {
      key: 'recordedBy',
      header: 'Recorded By',
      render: (e) => <span className="text-xs text-navy-500">{e.recordedBy}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-navy-900 tracking-tight">Operating Expenses</h2>
          <p className="text-xs text-navy-500 mt-0.5">
            Facility overheads, rent, maintenance, and staff costs for {currentGym?.name}
          </p>
        </div>
        <Button
          onClick={() => setIsRecordOpen(true)}
          leftIcon={<Plus className="w-4 h-4" />}
        >
          Record Expense
        </Button>
      </div>

      {/* Financial Health Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-surface-border shadow-subtle">
          <p className="text-xs font-semibold uppercase tracking-wider text-navy-500">Total Revenue</p>
          <p className="text-2xl font-extrabold text-emerald-600 mt-2">{formatCurrency(totalRevenue)}</p>
          <p className="text-xs text-navy-500 mt-1">Verified gross collections</p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-surface-border shadow-subtle">
          <p className="text-xs font-semibold uppercase tracking-wider text-navy-500">Total Expenses</p>
          <p className="text-2xl font-extrabold text-rose-600 mt-2">{formatCurrency(totalExpenses)}</p>
          <p className="text-xs text-navy-500 mt-1">Operational overhead disbursements</p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-surface-border shadow-subtle">
          <p className="text-xs font-semibold uppercase tracking-wider text-navy-500">Net Operating Balance</p>
          <p className={`text-2xl font-extrabold mt-2 ${netOperatingBalance >= 0 ? 'text-navy-900' : 'text-rose-600'}`}>
            {formatCurrency(netOperatingBalance)}
          </p>
          <p className="text-xs text-navy-500 mt-1">Net facility margin</p>
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white p-3 rounded-xl border border-surface-border shadow-subtle">
        {(['all', 'rent', 'utilities', 'salary', 'maintenance', 'marketing'] as const).map((cat) => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${
              categoryFilter === cat
                ? 'bg-navy-900 text-white shadow-subtle'
                : 'text-navy-600 hover:bg-surface-hover'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <Table
        data={filteredExpenses}
        columns={columns}
        keyExtractor={(e) => e.id}
        isLoading={loading}
        searchable={true}
        searchPlaceholder="Search expense title or reference..."
        searchFilter={(e, q) =>
          Boolean(
            e.title.toLowerCase().includes(q) ||
            e.category.toLowerCase().includes(q) ||
            (e.reference && e.reference.toLowerCase().includes(q))
          )
        }
        emptyTitle="No expenses recorded"
        emptyDescription="Keep track of operational overheads and monthly disbursements."
        emptyActionLabel="Record First Expense"
        onEmptyAction={() => setIsRecordOpen(true)}
      />

      <RecordExpenseModal
        isOpen={isRecordOpen}
        onClose={() => setIsRecordOpen(false)}
        onSave={handleAddExpense}
      />
    </div>
  );
};
