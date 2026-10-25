import React, { useState, useEffect } from 'react';
import {
  Users,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Eye,
  Edit2,
  Trash2,
  CreditCard,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { memberService } from '../../services/memberService';
import { planService } from '../../services/planService';
import { attendanceService } from '../../services/attendanceService';
import { Member, MemberStatus } from '../../types/member';
import { MembershipPlan } from '../../types/membership';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Table, Column } from '../../components/common/Table';
import { AddEditMemberModal } from './AddEditMemberModal';
import { MemberDetailModal } from './MemberDetailModal';
import { AssignPlanModal } from '../memberships/AssignPlanModal';
import { useToast } from '../../context/ToastContext';
import { formatDate, formatPhone, getDaysUntilExpiry } from '../../utils/formatters';

export const MemberList: React.FC = () => {
  const { currentGym, userProfile } = useAuth();
  const { success, error } = useToast();

  const [members, setMembers] = useState<Member[]>([]);
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedPlanFilter, setSelectedPlanFilter] = useState<string>('all');

  // Modals state
  const [isAddEditOpen, setIsAddEditOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isAssignPlanOpen, setIsAssignPlanOpen] = useState(false);

  const [selectedMember, setSelectedMember] = useState<Member | null>(null);

  const gymId = currentGym?.id || 'young-fitness';

  const fetchMembersAndPlans = async () => {
    setLoading(true);
    try {
      const [mList, pList] = await Promise.all([
        memberService.getMembers(gymId),
        planService.getPlans(gymId),
      ]);
      setMembers(mList);
      setPlans(pList);
    } catch (err) {
      console.error(err);
      error('Load Error', 'Failed to load member records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMembersAndPlans();
  }, [gymId]);

  const handleSaveMember = async (data: Partial<Member>) => {
    try {
      if (selectedMember) {
        await memberService.updateMember(gymId, selectedMember.id, data);
        success('Member Updated', `${data.fullName || 'Member'} has been updated successfully.`);
      } else {
        await memberService.addMember(gymId, data as any);
        success('Member Registered', `${data.fullName} is now registered in ${currentGym?.name}.`);
      }
      fetchMembersAndPlans();
    } catch (err) {
      error('Save Failed', 'Could not save member details.');
    }
  };

  const handleDeleteMember = async (memberId: string) => {
    try {
      await memberService.deleteMember(gymId, memberId);
      success('Member Removed', 'Record successfully removed from gym database.');
      fetchMembersAndPlans();
    } catch (err) {
      error('Delete Failed', 'Failed to remove member record.');
    }
  };

  const handleQuickCheckIn = async (memberId: string) => {
    try {
      await attendanceService.checkIn(gymId, memberId, userProfile?.displayName || 'Front Desk');
      success('Check-in Recorded', 'Member successfully checked in for today.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Member check-in failed.';
      error('Check-in Alert', msg);
    }
  };

  // Filtered members list
  const filteredMembers = members.filter((m) => {
    if (statusFilter !== 'all' && m.status !== statusFilter) return false;
    if (selectedPlanFilter !== 'all' && m.activePlanId !== selectedPlanFilter) return false;
    return true;
  });

  const columns: Column<Member>[] = [
    {
      key: 'fullName',
      header: 'Member',
      render: (m) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-brand-500/10 border border-brand-500/20 text-brand-600 flex items-center justify-center font-bold text-xs flex-shrink-0">
            {m.fullName.charAt(0)}
          </div>
          <div>
            <button
              onClick={() => {
                setSelectedMember(m);
                setIsDetailOpen(true);
              }}
              className="font-semibold text-navy-900 hover:text-brand-600 transition-colors text-left leading-tight"
            >
              {m.fullName}
            </button>
            <p className="text-[11px] text-navy-500 font-mono mt-0.5">{m.memberNumber}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Contact',
      render: (m) => (
        <div className="text-xs">
          <p className="text-navy-800 font-medium">{formatPhone(m.phone)}</p>
          <p className="text-navy-500 text-[11px] truncate max-w-[140px]">{m.email || '—'}</p>
        </div>
      ),
    },
    {
      key: 'activePlanName',
      header: 'Assigned Plan',
      render: (m) => (
        <div className="text-xs">
          <p className="font-semibold text-navy-800">{m.activePlanName || 'No Plan'}</p>
          {m.planExpiryDate && (
            <p className="text-[10px] text-navy-500">Exp: {formatDate(m.planExpiryDate)}</p>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (m) => {
        const days = getDaysUntilExpiry(m.planExpiryDate);
        return (
          <div className="flex items-center gap-1.5">
            <Badge variant={m.status}>{m.status}</Badge>
            {m.status === 'expiring' && days !== null && (
              <span className="text-[10px] text-amber-600 font-medium">({days}d)</span>
            )}
          </div>
        );
      },
    },
    {
      key: 'joinDate',
      header: 'Joined On',
      render: (m) => <span className="text-xs text-navy-600">{formatDate(m.joinDate)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (m) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => handleQuickCheckIn(m.id)}
            title="Fast Check-in"
            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-colors"
          >
            <UserCheck className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setSelectedMember(m);
              setIsAssignPlanOpen(true);
            }}
            title="Renew / Assign Plan"
            className="p-1.5 rounded-lg text-brand-600 hover:bg-brand-50 transition-colors"
          >
            <CreditCard className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setSelectedMember(m);
              setIsDetailOpen(true);
            }}
            title="View Details"
            className="p-1.5 rounded-lg text-navy-500 hover:bg-surface-hover transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setSelectedMember(m);
              setIsAddEditOpen(true);
            }}
            title="Edit Member"
            className="p-1.5 rounded-lg text-navy-500 hover:bg-surface-hover transition-colors"
          >
            <Edit2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-navy-900 tracking-tight">Members Management</h2>
          <p className="text-xs text-navy-500 mt-0.5">
            Registered customer directory for {currentGym?.name} ({members.length} total)
          </p>
        </div>
        <Button
          onClick={() => {
            setSelectedMember(null);
            setIsAddEditOpen(true);
          }}
          leftIcon={<Plus className="w-4 h-4" />}
        >
          Add New Member
        </Button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-surface-border shadow-subtle">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'active', 'expiring', 'expired', 'inactive'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${
                statusFilter === st
                  ? 'bg-navy-900 text-white shadow-subtle'
                  : 'text-navy-600 hover:bg-surface-hover'
              }`}
            >
              {st}
              {st !== 'all' && (
                <span className="ml-1.5 opacity-70">
                  ({members.filter((m) => m.status === st).length})
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Plan Filter */}
        <div className="flex items-center gap-2 text-xs">
          <span className="text-navy-500">Filter by Plan:</span>
          <select
            value={selectedPlanFilter}
            onChange={(e) => setSelectedPlanFilter(e.target.value)}
            className="rounded-lg border border-surface-border bg-white px-2.5 py-1 text-xs text-navy-800 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="all">All Plans</option>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Members Table */}
      <Table
        data={filteredMembers}
        columns={columns}
        keyExtractor={(m) => m.id}
        isLoading={loading}
        searchable={true}
        searchPlaceholder="Search by name, ID (e.g. YF-1001), or phone..."
        searchFilter={(m, query) =>
          m.fullName.toLowerCase().includes(query) ||
          m.memberNumber.toLowerCase().includes(query) ||
          m.phone.includes(query)
        }
        emptyTitle="No members match criteria"
        emptyDescription="Try clearing filters or search queries to see all members."
        emptyActionLabel="Register First Member"
        onEmptyAction={() => {
          setSelectedMember(null);
          setIsAddEditOpen(true);
        }}
      />

      {/* Add / Edit Modal */}
      <AddEditMemberModal
        isOpen={isAddEditOpen}
        onClose={() => setIsAddEditOpen(false)}
        onSave={handleSaveMember}
        member={selectedMember}
        plans={plans}
      />

      {/* Detail Modal */}
      <MemberDetailModal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        member={selectedMember}
        onEdit={(m) => {
          setSelectedMember(m);
          setIsAddEditOpen(true);
        }}
        onDelete={handleDeleteMember}
        onCheckIn={handleQuickCheckIn}
        onRenew={(m) => {
          setSelectedMember(m);
          setIsAssignPlanOpen(true);
        }}
      />

      {/* Assign / Renew Plan Modal */}
      {selectedMember && (
        <AssignPlanModal
          isOpen={isAssignPlanOpen}
          onClose={() => setIsAssignPlanOpen(false)}
          member={selectedMember}
          plans={plans}
          onSuccess={() => {
            fetchMembersAndPlans();
          }}
        />
      )}
    </div>
  );
};
