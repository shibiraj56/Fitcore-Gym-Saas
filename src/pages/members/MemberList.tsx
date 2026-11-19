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
  MessageSquare,
  MoreVertical,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { memberService } from '../../services/memberService';
import { planService } from '../../services/planService';
import { attendanceService } from '../../services/attendanceService';
import { notificationService } from '../../services/notificationService';
import { membershipService } from '../../services/membershipService';
import { Member, MemberStatus } from '../../types/member';
import { MembershipPlan, MemberMembership } from '../../types/membership';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Table, Column } from '../../components/common/Table';
import { AddEditMemberModal } from './AddEditMemberModal';
import { MemberDetailModal } from './MemberDetailModal';
import { AssignPlanModal } from '../memberships/AssignPlanModal';
import { WhatsAppDraftModal } from '../../components/common/WhatsAppDraftModal';
import { Drawer } from '../../components/common/Modal';
import { useToast } from '../../context/ToastContext';
import { formatDate, formatPhone, getDaysUntilExpiry, calculateEndDate, getTodayDateStr } from '../../utils/formatters';
import { clsx } from 'clsx';

export const MemberList: React.FC = () => {
  const { currentGym, userProfile, isDemoMode } = useAuth();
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
  const [isWhatsAppOpen, setIsWhatsAppOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [whatsAppMember, setWhatsAppMember] = useState<Member | null>(null);

  const gymId = (isDemoMode ? currentGym?.id : userProfile?.gymId || currentGym?.id) || 'young-fitness';

  const fetchMembersAndPlans = async () => {
    setLoading(true);
    try {
      const [mList, pList, mbrList] = await Promise.all([
        memberService.getMembers(gymId),
        planService.getPlans(gymId),
        membershipService.getMemberships(gymId).catch(() => []),
      ]);

      const mbrMap = new Map<string, MemberMembership>();
      for (const mbr of mbrList) {
        if (mbr.status !== 'cancelled' && mbr.endDate) {
          if (mbr.memberId) mbrMap.set(mbr.memberId, mbr);
          if (mbr.memberNumber) mbrMap.set(mbr.memberNumber, mbr);
        }
      }

      const enrichedMembers = mList.map((m) => {
        const mbr = mbrMap.get(m.id) || (m.memberNumber ? mbrMap.get(m.memberNumber) : undefined);
        if (!mbr) return m;
        return {
          ...m,
          planExpiryDate: m.planExpiryDate || mbr.endDate,
          activePlanName: m.activePlanName || mbr.planName,
          activePlanId: m.activePlanId || mbr.planId,
        };
      });

      setMembers(enrichedMembers);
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

        // Synchronize membership record if a new or updated plan is assigned
        if (data.activePlanId && data.activePlanId !== selectedMember.activePlanId) {
          const plan = plans.find((p) => p.id === data.activePlanId);
          if (plan) {
            const startDate = getTodayDateStr();
            const endDate = data.planExpiryDate || calculateEndDate(startDate, plan.durationDays);
            await membershipService.assignMembership(gymId, {
              memberId: selectedMember.id,
              memberName: selectedMember.fullName,
              memberNumber: selectedMember.memberNumber,
              planId: plan.id,
              planName: plan.name,
              startDate,
              endDate,
              price: plan.price,
              paidAmount: 0,
              status: 'active',
              paymentStatus: 'unpaid',
            });
          }
        }
      } else {
        const newMember = await memberService.addMember(gymId, data as any);
        success(
          'Member Registered',
          `${data.fullName} (${data.memberNumber}) is now registered in ${currentGym?.name}.`
        );

        // Automatically create initial membership record when plan is assigned at registration
        if (newMember?.id && data.activePlanId) {
          const plan = plans.find((p) => p.id === data.activePlanId);
          // Membership start date is today (registration date), keeping joining date and membership start date logically separate
          const startDate = getTodayDateStr();
          const endDate = data.planExpiryDate || calculateEndDate(startDate, plan?.durationDays || 30);
          await membershipService.assignMembership(gymId, {
            memberId: newMember.id,
            memberName: newMember.fullName,
            memberNumber: newMember.memberNumber,
            planId: data.activePlanId,
            planName: data.activePlanName || plan?.name || 'Membership Plan',
            startDate,
            endDate,
            price: plan?.price || 0,
            paidAmount: 0,
            status: 'active',
            paymentStatus: 'unpaid',
          });
        }

        // Automatically trigger welcome message if active package is assigned
        if (newMember?.id) {
          notificationService.triggerMemberWelcome({
            gymId,
            memberId: newMember.id,
          });
        }
      }
      fetchMembersAndPlans();
      setIsAddEditOpen(false);
      setIsDrawerOpen(false);
    } catch (err: any) {
      const msg = err?.message || 'Could not save member details.';
      error('Save Failed', msg);
      throw err;
    }
  };

  const handleOpenWhatsAppModal = (m: Member) => {
    setWhatsAppMember(m);
    setIsWhatsAppOpen(true);
  };

  const handleSendWelcomeWhatsApp = handleOpenWhatsAppModal;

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

  const handleOpenDrawer = (member: Member) => {
    setSelectedMember(member);
    setIsDrawerOpen(true);
  };

  const getEffectiveStatus = (m: Member): string => {
    if (m.status === 'inactive') return 'inactive';
    const days = m.planExpiryDate ? getDaysUntilExpiry(m.planExpiryDate) : null;
    if (days !== null && days < 0) return 'expired';
    if (days !== null && days >= 0 && days <= 7) return 'expiring';
    return m.status || 'active';
  };

  // Filtered members list
  const filteredMembers = members.filter((m) => {
    const effStatus = getEffectiveStatus(m);
    if (statusFilter !== 'all') {
      if (statusFilter === 'expiring' && effStatus !== 'expiring') return false;
      if (statusFilter === 'expired' && effStatus !== 'expired') return false;
      if (statusFilter === 'active' && (m.status === 'inactive' || effStatus === 'expired')) return false;
      if (statusFilter === 'inactive' && effStatus !== 'inactive') return false;
    }
    if (selectedPlanFilter !== 'all' && m.activePlanId !== selectedPlanFilter) return false;
    return true;
  });

  const columns: Column<Member>[] = [
    {
      key: 'fullName',
      header: 'Member',
      render: (m) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-[var(--brand-subtle)] border border-[var(--brand-primary)]/30 text-[var(--brand-primary)] flex items-center justify-center font-bold text-xs flex-shrink-0 shadow-[0_0_20px_var(--brand-glow)]">
            {m.fullName.charAt(0)}
          </div>
          <div>
            <button
              onClick={() => handleOpenDrawer(m)}
              className="font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] transition-colors text-left leading-tight"
            >
              {m.fullName}
            </button>
            <p className="text-[11px] text-[var(--text-muted)] font-mono mt-0.5">{m.memberNumber}</p>
          </div>
        </div>
      ),
      minWidth: '200px',
    },
    {
      key: 'phone',
      header: 'Contact',
      render: (m) => (
        <div className="text-xs">
          <p className="text-[var(--text-primary)] font-medium">{formatPhone(m.phone)}</p>
          <p className="text-[var(--text-muted)] text-[11px] truncate max-w-[140px]">{m.email || '—'}</p>
        </div>
      ),
      hideOnMobile: true,
    },
    {
      key: 'activePlanName',
      header: 'Assigned Plan',
      render: (m) => (
        <div className="text-xs">
          <p className="font-semibold text-[var(--text-primary)]">{m.activePlanName || 'No Plan'}</p>
          {m.planExpiryDate && (
            <p className="text-[10px] text-[var(--text-muted)]">Exp: {formatDate(m.planExpiryDate)}</p>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (m) => {
        const days = m.planExpiryDate ? getDaysUntilExpiry(m.planExpiryDate) : null;
        const effStatus = getEffectiveStatus(m);
        const isExpiring = effStatus === 'expiring';
        const isExp = effStatus === 'expired';

        return (
          <div className="flex items-center gap-1.5">
            <Badge variant={effStatus as any}>{effStatus}</Badge>
            {isExpiring && days !== null && (
              <span className="text-[10px] text-[var(--warning-main)] font-semibold">({days}d)</span>
            )}
            {isExp && days !== null && (
              <span className="text-[10px] text-[var(--error-main)] font-semibold">({Math.abs(days)}d ago)</span>
            )}
          </div>
        );
      },
    },
    {
      key: 'joinDate',
      header: 'Joined On',
      render: (m) => <span className="text-xs text-[var(--text-muted)]">{formatDate(m.joinDate)}</span>,
      hideOnMobile: true,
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
            className="p-1.5 rounded-lg text-[var(--success-main)] hover:bg-[var(--success-bg)] transition-colors"
          >
            <UserCheck className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setSelectedMember(m);
              setIsAssignPlanOpen(true);
            }}
            title="Renew / Assign Plan"
            className="p-1.5 rounded-lg text-[var(--brand-primary)] hover:bg-[var(--brand-subtle)] transition-colors"
          >
            <CreditCard className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleOpenDrawer(m)}
            title="View Details"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleSendWelcomeWhatsApp(m)}
            title="Send WhatsApp Welcome & Plan Confirmation"
            className="p-1.5 rounded-lg text-[var(--success-main)] hover:bg-[var(--success-bg)] transition-colors"
          >
            <MessageSquare className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setSelectedMember(m);
              setIsAddEditOpen(true);
            }}
            title="Edit Member"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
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
          <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">Members Management</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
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
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-card)] p-3 rounded-xl border border-[var(--border-primary)] shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'active', 'expiring', 'expired', 'inactive'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={clsx(
                'px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all',
                statusFilter === st
                  ? 'bg-[var(--brand-primary)] text-[var(--text-inverse)] shadow-[0_0_20px_var(--brand-glow)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              )}
            >
              {st}
              {st !== 'all' && (
                <span className="ml-1.5 opacity-70">
                  ({
                    st === 'active'
                      ? members.filter((m) => m.status !== 'inactive' && getEffectiveStatus(m) !== 'expired').length
                      : members.filter((m) => getEffectiveStatus(m) === st).length
                  })
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Plan Filter */}
        <div className="flex items-center gap-2 text-xs">
          <span className="text-[var(--text-muted)]">Filter by Plan:</span>
          <select
            value={selectedPlanFilter}
            onChange={(e) => setSelectedPlanFilter(e.target.value)}
            className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/40 focus:border-[var(--brand-primary)]"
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
        stickyHeader
        hoverable
      />

      {/* Add / Edit Modal */}
      <AddEditMemberModal
        isOpen={isAddEditOpen}
        onClose={() => setIsAddEditOpen(false)}
        onSave={handleSaveMember}
        member={selectedMember}
        plans={plans}
        existingMembers={members}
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

      {/* Free WhatsApp Draft Modal */}
      <WhatsAppDraftModal
        isOpen={isWhatsAppOpen}
        onClose={() => {
          setIsWhatsAppOpen(false);
          setWhatsAppMember(null);
        }}
        member={whatsAppMember}
        initialType="general"
      />

      {/* Member Detail Drawer - Mobile friendly side panel */}
      <Drawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        title="Member Details"
        size="lg"
        position="right"
      >
        {selectedMember && (
          <MemberDetailModal
            isOpen={true}
            onClose={() => setIsDrawerOpen(false)}
            member={selectedMember}
            onEdit={(m) => {
              setSelectedMember(m);
              setIsAddEditOpen(true);
              setIsDrawerOpen(false);
            }}
            onDelete={handleDeleteMember}
            onCheckIn={handleQuickCheckIn}
            onRenew={(m) => {
              setSelectedMember(m);
              setIsAssignPlanOpen(true);
              setIsDrawerOpen(false);
            }}
          />
        )}
      </Drawer>
    </div>
  );
};