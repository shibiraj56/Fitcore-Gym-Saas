import React, { useState, useEffect } from 'react';
import { CreditCard, Plus, RefreshCw, Filter, Search, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { membershipService } from '../../services/membershipService';
import { memberService } from '../../services/memberService';
import { planService } from '../../services/planService';
import { MemberMembership, MembershipPlan } from '../../types/membership';
import { Member } from '../../types/member';
import { Table, Column } from '../../components/common/Table';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { AssignPlanModal } from './AssignPlanModal';
import { CollectPaymentModal } from './CollectPaymentModal';
import { NOTIFICATION_EVENT } from '../../services/appNotificationService';
import { formatCurrency, formatDate, getDaysUntilExpiry, formatSubscriptionStatus } from '../../utils/formatters';
import { clsx } from 'clsx';

export const MembershipList: React.FC = () => {
  const { currentGym, userProfile, isDemoMode } = useAuth();
  const [memberships, setMemberships] = useState<MemberMembership[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [collectingMembership, setCollectingMembership] = useState<MemberMembership | null>(null);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [isCollectOpen, setIsCollectOpen] = useState(false);

  // Authoritative gym tenant ID priority
  const gymId = (isDemoMode ? currentGym?.id : userProfile?.gymId || currentGym?.id) || 'young-fitness';

  const isExpiringSoon = (m: MemberMembership) => {
    if (m.status !== 'active' || !m.endDate) return false;
    const days = getDaysUntilExpiry(m.endDate);
    return days !== null && days >= 0 && days <= 7;
  };

  const isExpired = (m: MemberMembership) => {
    if (m.status === 'cancelled' || m.status === 'renewed' || m.status === 'superseded' || !m.endDate) return false;
    const days = getDaysUntilExpiry(m.endDate);
    return days !== null && days < 0;
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [mList, mbrList, pList] = await Promise.all([
        memberService.getMembers(gymId),
        membershipService.getMemberships(gymId),
        planService.getPlans(gymId),
      ]);
      setMembers(mList);
      setMemberships(mbrList);
      setPlans(pList);
    } catch (err: unknown) {
      console.error(`[MembershipList Error] Failed to load data for gym "${gymId}":`, err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    // Invalidate and refetch immediately when real-time data events fire
    const handleDataChanged = () => {
      fetchData();
    };
    window.addEventListener(NOTIFICATION_EVENT, handleDataChanged);
    return () => {
      window.removeEventListener(NOTIFICATION_EVENT, handleDataChanged);
    };
  }, [gymId]);

  const filteredMemberships = memberships.filter((m) => {
    if (statusFilter === 'expiring' && !isExpiringSoon(m)) return false;
    if (statusFilter === 'expired' && !isExpired(m)) return false;
    if (statusFilter === 'active' && (m.status !== 'active' || isExpired(m))) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = m.memberName.toLowerCase().includes(q);
      const matchNumber = m.memberNumber.toLowerCase().includes(q);
      const matchPlan = m.planName.toLowerCase().includes(q);
      const matchStatus = (m.status || '').toLowerCase().includes(q);
      const matchDisplay = formatSubscriptionStatus(m.status).toLowerCase().includes(q);
      if (!matchName && !matchNumber && !matchPlan && !matchStatus && !matchDisplay) return false;
    }
    return true;
  });

  const columns: Column<MemberMembership>[] = [
    {
      key: 'memberName',
      header: 'Member',
      render: (m) => {
        const mem = members.find((x) => x.id === m.memberId || x.memberNumber === m.memberNumber);
        const name = m.memberName || mem?.fullName || 'Unknown Member';
        const num = m.memberNumber || mem?.memberNumber || m.memberId;
        return (
          <div>
            <p className="font-semibold text-[var(--text-primary)] leading-tight">{name}</p>
            <p className="text-[11px] text-[var(--text-muted)] font-mono mt-0.5">{num}</p>
          </div>
        );
      },
      minWidth: '200px',
    },
    {
      key: 'planName',
      header: 'Plan Package',
      render: (m) => (
        <span className="font-medium text-[var(--text-secondary)] text-xs">{m.planName}</span>
      ),
    },
    {
      key: 'dates',
      header: 'Validity Period',
      render: (m) => (
        <div className="text-xs">
          <p className="text-[var(--text-secondary)]">
            {formatDate(m.startDate)} <span className="text-[var(--text-muted)]">→</span> {formatDate(m.endDate)}
          </p>
          {m.endDate && (
            <p className="text-[10px] text-[var(--text-muted)]">
              {getDaysUntilExpiry(m.endDate)} days remaining
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'price',
      header: 'Price / Balance',
      render: (m) => (
        <div>
          <span className="font-bold text-[var(--text-primary)] text-xs">{formatCurrency(m.price)}</span>
          {m.paidAmount > 0 && m.paidAmount < m.price && (
            <p className="text-[10px] text-[var(--warning-main)] font-medium">
              Paid: {formatCurrency(m.paidAmount)} • Balance: {formatCurrency(m.price - m.paidAmount)}
            </p>
          )}
          {m.paidAmount >= m.price && m.paidAmount > 0 && (
            <p className="text-[10px] text-[var(--success-main)] font-medium">
              Fully Paid
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'paymentStatus',
      header: 'Payment',
      render: (m) => (
        <Badge variant={m.paymentStatus === 'paid' ? 'paid' : 'pending'}>
          {m.paymentStatus}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Subscription Status',
      render: (m) => {
        const days = m.endDate ? getDaysUntilExpiry(m.endDate) : null;
        const isExpiring = days !== null && days >= 0 && days <= 7;
        const isExp = days !== null && days < 0;
        const displayStatus =
          m.status === 'renewed'
            ? 'renewed'
            : m.status === 'superseded'
            ? 'superseded'
            : isExp
            ? 'expired'
            : isExpiring
            ? 'expiring'
            : (m.status || 'active');

        const statusLabel = formatSubscriptionStatus(displayStatus);

        return (
          <div className="flex items-center gap-1.5">
            <Badge variant={displayStatus}>{statusLabel}</Badge>
            {isExpiring && days !== null && m.status !== 'renewed' && m.status !== 'superseded' && (
              <span className="text-[10px] text-[var(--warning-main)] font-semibold">({days}d)</span>
            )}
            {isExp && days !== null && m.status !== 'renewed' && m.status !== 'superseded' && (
              <span className="text-[10px] text-[var(--error-main)] font-semibold">({Math.abs(days)}d ago)</span>
            )}
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (m) => {
        const mem = members.find((x) => x.id === m.memberId || x.memberNumber === m.memberNumber);
        const canRenew = m.status !== 'renewed' && m.status !== 'superseded' && m.status !== 'cancelled';
        const isUnpaid = m.paymentStatus !== 'paid';

        return (
          <div className="flex items-center justify-end gap-1.5">
            {canRenew && (
              <button
                onClick={() => {
                  setSelectedMember(
                    mem ||
                      ({
                        id: m.memberId,
                        gymId,
                        memberNumber: m.memberNumber,
                        fullName: m.memberName,
                        phone: '',
                        gender: 'other',
                        joinDate: m.startDate,
                        status: m.status,
                        createdAt: m.createdAt,
                      } as Member)
                  );
                  setIsAssignOpen(true);
                }}
                className="p-1.5 text-xs font-semibold text-[var(--brand-primary)] hover:text-[var(--brand-primary-hover)] hover:bg-[var(--brand-subtle)] rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer"
                title="Renew / Extend Plan"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Renew</span>
              </button>
            )}
            {isUnpaid && (
              <button
                onClick={() => {
                  setCollectingMembership(m);
                  setSelectedMember(
                    mem ||
                      ({
                        id: m.memberId,
                        gymId,
                        memberNumber: m.memberNumber,
                        fullName: m.memberName,
                        phone: '',
                        gender: 'other',
                        joinDate: m.startDate,
                        status: m.status,
                        createdAt: m.createdAt,
                      } as Member)
                  );
                  setIsCollectOpen(true);
                }}
                className="p-1.5 text-xs font-semibold text-[var(--warning-main)] hover:text-[var(--warning-main)] hover:bg-[var(--warning-bg)] rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer"
                title="Collect Due Payment"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Collect</span>
              </button>
            )}
            {m.status === 'active' && m.paymentStatus === 'paid' && !isExpiringSoon(m) && (
              <span className="inline-flex items-center gap-1.5 px-2 py-1 text-[10px] font-semibold text-[var(--success-main)] bg-[var(--success-bg)] border border-[var(--success-border)] rounded-lg">
                <CheckCircle2 className="w-3 h-3" />
                Active
              </span>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">Billing & Memberships</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Member subscription records & renewal tracking for {currentGym?.name || 'Facility'}
          </p>
        </div>
        <Button
          onClick={() => {
            setSelectedMember(null);
            setIsAssignOpen(true);
          }}
          disabled={members.length === 0}
          leftIcon={<Plus className="w-4 h-4" />}
        >
          Assign / Renew Plan
        </Button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card className="p-4" variant="default">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Active Subscriptions</p>
              <p className="text-2xl font-extrabold text-[var(--success-main)] mt-1">
                {memberships.filter((m) => m.status === 'active' && !isExpired(m)).length}
              </p>
            </div>
            <CreditCard className="w-8 h-8 text-[var(--success-main)]/30" />
          </div>
        </Card>

        <Card className="p-4" variant="default">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Expiring Soon</p>
              <p className="text-2xl font-extrabold text-[var(--warning-main)] mt-1">
                {memberships.filter(isExpiringSoon).length}
              </p>
            </div>
            <AlertTriangle className="w-8 h-8 text-[var(--warning-main)]/30" />
          </div>
        </Card>

        <Card className="p-4" variant="default">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Expired</p>
              <p className="text-2xl font-extrabold text-[var(--error-main)] mt-1">
                {memberships.filter(isExpired).length}
              </p>
            </div>
            <AlertTriangle className="w-8 h-8 text-[var(--error-main)]/30" />
          </div>
        </Card>

        <Card className="p-4" variant="default">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Pending Payments</p>
              <p className="text-2xl font-extrabold text-[var(--brand-primary)] mt-1">
                {memberships.filter((m) => m.status === 'active' && m.paymentStatus !== 'paid').length}
              </p>
            </div>
            <CreditCard className="w-8 h-8 text-[var(--brand-primary)]/30" />
          </div>
        </Card>
      </div>

      {/* Filter Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[var(--bg-card)] p-3 rounded-xl border border-[var(--border-primary)] shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'active', 'expiring', 'expired'] as const).map((st) => {
            const count =
              st === 'all'
                ? memberships.length
                : st === 'active'
                ? memberships.filter((m) => m.status === 'active' && !isExpired(m)).length
                : st === 'expiring'
                ? memberships.filter(isExpiringSoon).length
                : memberships.filter(isExpired).length;

            return (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={clsx(
                  'px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer',
                  statusFilter === st
                    ? 'bg-[var(--brand-primary)] text-[var(--text-inverse)] shadow-[0_0_20px_var(--brand-glow)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                )}
              >
                {st} <span className="ml-1 opacity-75">({count})</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
          <input
            type="text"
            placeholder="Search member, plan, or ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3.5 py-1.5 text-xs rounded-lg border bg-[var(--bg-elevated)] focus:bg-[var(--bg-hover)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/40 focus:border-[var(--brand-primary)] transition-all"
          />
        </div>
      </div>

      <Table
        data={filteredMemberships}
        columns={columns}
        keyExtractor={(m) => m.id}
        isLoading={loading}
        searchable={false}
        emptyTitle="No memberships recorded"
        emptyDescription="Assign membership plans to registered members to track active subscriptions."
        emptyActionLabel={members.length > 0 ? 'Assign Membership Plan' : undefined}
        onEmptyAction={() => {
          if (members.length > 0) {
            setSelectedMember(members[0]);
            setIsAssignOpen(true);
          }
        }}
        stickyHeader
        hoverable
      />

      <AssignPlanModal
        isOpen={isAssignOpen}
        onClose={() => setIsAssignOpen(false)}
        member={selectedMember}
        members={members}
        memberships={memberships}
        plans={plans}
        onSuccess={fetchData}
      />

      <CollectPaymentModal
        isOpen={isCollectOpen}
        onClose={() => {
          setIsCollectOpen(false);
          setCollectingMembership(null);
        }}
        membership={collectingMembership}
        member={selectedMember}
        onSuccess={fetchData}
      />
    </div>
  );
};