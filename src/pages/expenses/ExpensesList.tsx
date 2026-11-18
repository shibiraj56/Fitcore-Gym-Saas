import React, { useState, useEffect } from 'react';
import { TrendingDown, Plus, Search, Tag, DollarSign, Wallet, Filter, AlertTriangle, TrendingUp, Download } from 'lucide-react';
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
import { clsx } from 'clsx';

export const ExpensesList: React.FC = () => {
  const { currentGym, userProfile, isDemoMode } = useAuth();
  const { success, error } = useToast();

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isRecordOpen, setIsRecordOpen] = useState(false);

  // Strict tenant resolution: never fall back to hardcoded default gym in live mode
  const gymId = (isDemoMode ? currentGym?.id : userProfile?.gymId || currentGym?.id) || '';

  const isTrainer = userProfile?.role === 'trainer';

  const fetchData = async () => {
    if (isTrainer) {
      setLoading(false);
      return;
    }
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
  }, [gymId, isTrainer]);

  const handleAddExpense = async (data: any) => {
    if (isTrainer) {
      error('403 Forbidden', 'Trainers are not authorized to record operating expenses.');
      return;
    }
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

  // Category breakdown
  const categoryBreakdown = expenses.reduce((acc, e) => {
    acc[e.category] = (acc[e.category] || 0) + e.amount;
    return acc;
  }, {} as Record<string, number>);

  const categories: ExpenseCategory[] = ['rent', 'utilities', 'salary', 'maintenance', 'marketing', 'equipment', 'insurance', 'other'];

  const filteredExpenses = expenses.filter((e) => {
    if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = e.title.toLowerCase().includes(q);
      const matchCategory = e.category.toLowerCase().includes(q);
      const matchRef = e.reference?.toLowerCase().includes(q);
      if (!matchTitle && !matchCategory && !matchRef) return false;
    }
    return true;
  });

  const columns: Column<Expense>[] = [
    {
      key: 'title',
      header: 'Expense Item',
      render: (e) => (
        <div>
          <p className="font-semibold text-[var(--text-primary)] leading-tight">{e.title}</p>
          {e.description && (
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5 max-w-sm truncate">{e.description}</p>
          )}
        </div>
      ),
      minWidth: '200px',
    },
    {
      key: 'category',
      header: 'Category',
      render: (e) => (
        <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize bg-[var(--bg-elevated)] border border-[var(--border-primary)] text-[var(--text-secondary)]">
          {e.category}
        </span>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (e) => (
        <span className="font-bold text-[var(--text-primary)] text-xs">{formatCurrency(e.amount)}</span>
      ),
    },
    {
      key: 'reference',
      header: 'Reference #',
      render: (e) => (
        <span className="font-mono text-xs text-[var(--text-muted)]">{e.reference || '—'}</span>
      ),
      hideOnMobile: true,
    },
    {
      key: 'date',
      header: 'Date',
      render: (e) => <span className="text-xs text-[var(--text-muted)]">{formatDate(e.date)}</span>,
    },
    {
      key: 'recordedBy',
      header: 'Recorded By',
      render: (e) => <span className="text-xs text-[var(--text-muted)]">{e.recordedBy}</span>,
      hideOnMobile: true,
    },
  ];

  if (isTrainer) {
    return (
      <div className="p-8 text-center bg-[var(--bg-card)] rounded-2xl border border-[var(--border-primary)] shadow-sm max-w-lg mx-auto my-12">
        <div className="w-12 h-12 bg-[var(--error-bg)] text-[var(--error-main)] rounded-xl flex items-center justify-center mx-auto mb-4 font-bold text-lg border border-[var(--error-border)]">
          403
        </div>
        <h2 className="text-lg font-bold text-[var(--text-primary)] mb-1">Access Restricted</h2>
        <p className="text-xs text-[var(--text-muted)] mb-4">
          Trainers are not authorized to view, create, or manage operating expenses.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">Operating Expenses</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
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
        <Card className="p-5" variant="default">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Total Revenue</p>
              <p className="text-2xl font-extrabold text-[var(--success-main)] mt-2">{formatCurrency(totalRevenue)}</p>
              <p className="text-xs text-[var(--text-muted)] mt-1">Verified gross collections</p>
            </div>
            <TrendingUp className="w-10 h-10 text-[var(--success-main)]/30" />
          </div>
        </Card>

        <Card className="p-5" variant="default">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Total Expenses</p>
              <p className="text-2xl font-extrabold text-[var(--error-main)] mt-2">{formatCurrency(totalExpenses)}</p>
              <p className="text-xs text-[var(--text-muted)] mt-1">Operational overhead disbursements</p>
            </div>
            <TrendingDown className="w-10 h-10 text-[var(--error-main)]/30" />
          </div>
        </Card>

        <Card className="p-5" variant={netOperatingBalance >= 0 ? 'premium' : 'default'}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Net Operating Balance</p>
              <p className={clsx('text-2xl font-extrabold mt-2', netOperatingBalance >= 0 ? 'text-[var(--text-primary)]' : 'text-[var(--error-main)]')}>
                {formatCurrency(netOperatingBalance)}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">Net facility margin</p>
            </div>
            <Wallet className={clsx('w-10 h-10', netOperatingBalance >= 0 ? 'text-[var(--success-main)]/30' : 'text-[var(--error-main)]/30')} />
          </div>
        </Card>
      </div>

      {/* Category Breakdown */}
      <Card variant="elevated" title="Expense Breakdown by Category" subtitle="Click a category to filter the table">
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => {
            const amount = categoryBreakdown[cat] || 0;
            const percentage = totalExpenses > 0 ? ((amount / totalExpenses) * 100).toFixed(1) : 0;
            return (
              <button
                key={cat}
                onClick={() => setCategoryFilter(categoryFilter === cat ? 'all' : cat)}
                className={clsx(
                  'flex items-center gap-2 px-3 py-2 rounded-xl text-xs transition-all border',
                  categoryFilter === cat
                    ? 'bg-[var(--brand-primary)] text-[var(--text-inverse)] border-[var(--brand-primary)] shadow-[0_0_20px_var(--brand-glow)]'
                    : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border-[var(--border-primary)] hover:border-[var(--brand-primary)]/40 hover:text-[var(--brand-primary)]'
                )}
              >
                <span className="font-semibold">{cat}</span>
                <span className="font-mono text-[10px] opacity-80">{formatCurrency(amount)}</span>
                <span className="text-[10px] opacity-60">({percentage}%)</span>
              </button>
            );
          })}
          <button
            onClick={() => setCategoryFilter('all')}
            className={clsx(
              'flex items-center gap-2 px-3 py-2 rounded-xl text-xs transition-all border font-semibold',
              categoryFilter === 'all'
                ? 'bg-[var(--brand-primary)] text-[var(--text-inverse)] border-[var(--brand-primary)] shadow-[0_0_20px_var(--brand-glow)]'
                : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border-[var(--border-primary)] hover:border-[var(--brand-primary)]/40 hover:text-[var(--brand-primary)]'
            )}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>All</span>
          </button>
        </div>
      </Card>

      {/* Search Bar */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
        <input
          type="text"
          placeholder="Search expense title or reference..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-9 pr-3.5 py-1.5 text-xs rounded-lg border bg-[var(--bg-elevated)] focus:bg-[var(--bg-hover)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/40 focus:border-[var(--brand-primary)] transition-all"
        />
      </div>

      <Table
        data={filteredExpenses}
        columns={columns}
        keyExtractor={(e) => e.id}
        isLoading={loading}
        searchable={false}
        emptyTitle="No expenses recorded"
        emptyDescription="Keep track of operational overheads and monthly disbursements."
        emptyActionLabel="Record First Expense"
        onEmptyAction={() => setIsRecordOpen(true)}
        stickyHeader
        hoverable
      />

      <RecordExpenseModal
        isOpen={isRecordOpen}
        onClose={() => setIsRecordOpen(false)}
        onSave={handleAddExpense}
      />
    </div>
  );
};