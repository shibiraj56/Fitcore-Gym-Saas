import React, { useState, useEffect } from 'react';
import { CreditCard, Plus, Search, Calendar, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { membershipService } from '../../services/membershipService';
import { memberService } from '../../services/memberService';
import { planService } from '../../services/planService';
import { MemberMembership, MembershipPlan } from '../../types/membership';
import { Member } from '../../types/member';
import { Table, Column } from '../../components/common/Table';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { AssignPlanModal } from './AssignPlanModal';
import { formatCurrency, formatDate, getDaysUntilExpiry } from '../../utils/formatters';

export const MembershipList: React.FC = () => {
  const { currentGym } = useAuth();
  const [memberships, setMemberships] = useState<MemberMembership[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [isAssignOpen, setIsAssignOpen] = useState(false);

  const gymId = currentGym?.id || 'young-fitness';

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
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [gymId]);

  const filteredMemberships = memberships.filter((m) => {
    if (statusFilter !== 'all' && m.status !== statusFilter) return false;
    return true;
  });

  const columns: Column<MemberMembership>[] = [
    {
      key: 'memberName',
      header: 'Member',
      render: (m) => (
        <div>
          <p className="font-semibold text-white leading-tight">{m.memberName}</p>
          <p className="text-[11px] text-navy-400 font-mono mt-0.5">{m.memberNumber}</p>
        </div>
      ),
    },
    {
      key: 'planName',
      header: 'Plan Package',
      render: (m) => (
        <span className="font-medium text-navy-200 text-xs">{m.planName}</span>
      ),
    },
    {
      key: 'dates',
      header: 'Validity Period',
      render: (m) => (
        <div className="text-xs">
          <p className="text-navy-300">
            {formatDate(m.startDate)} <span className="text-navy-500">→</span> {formatDate(m.endDate)}
          </p>
          {m.endDate && (
            <p className="text-[10px] text-navy-400">
              {getDaysUntilExpiry(m.endDate)} days remaining
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'price',
      header: 'Price',
      render: (m) => (
        <span className="font-bold text-white text-xs">{formatCurrency(m.price)}</span>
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
      render: (m) => <Badge variant={m.status}>{m.status}</Badge>,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (m) => {
        const mem = members.find((x) => x.id === m.memberId);
        return (
          <button
            onClick={() => {
              if (mem) {
                setSelectedMember(mem);
                setIsAssignOpen(true);
              }
            }}
            className="p-1.5 text-xs font-semibold text-brand-400 hover:text-brand-300 hover:bg-brand-500/10 rounded-lg transition-colors inline-flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Renew</span>
          </button>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Active Subscriptions</h2>
          <p className="text-xs text-navy-400 mt-0.5">
            Member subscription records & renewal tracking for {currentGym?.name}
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 bg-surface-card p-3 rounded-xl border border-surface-border shadow-subtle">
        {(['all', 'active', 'expiring', 'expired'] as const).map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${
              statusFilter === st
                ? 'bg-brand-500 text-white shadow-violet-subtle'
                : 'text-navy-400 hover:text-white hover:bg-surface-elevated'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      <Table
        data={filteredMemberships}
        columns={columns}
        keyExtractor={(m) => m.id}
        isLoading={loading}
        searchable={true}
        searchPlaceholder="Search member name or ID..."
        searchFilter={(m, query) =>
          m.memberName.toLowerCase().includes(query) ||
          m.memberNumber.toLowerCase().includes(query) ||
          m.planName.toLowerCase().includes(query)
        }
        emptyTitle="No memberships recorded"
        emptyDescription="Assign membership plans to registered members."
      />

      {selectedMember && (
        <AssignPlanModal
          isOpen={isAssignOpen}
          onClose={() => setIsAssignOpen(false)}
          member={selectedMember}
          plans={plans}
          onSuccess={fetchData}
        />
      )}
    </div>
  );
};
