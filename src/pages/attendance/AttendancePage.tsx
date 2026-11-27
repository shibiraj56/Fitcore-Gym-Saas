import React, { useState, useEffect, useRef } from 'react';
import {
  UserCheck,
  Search,
  CheckCircle2,
  Clock,
  Calendar,
  XCircle,
  ArrowRight,
  LogOut,
  Users,
  Activity,
  CheckCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { attendanceService } from '../../services/attendanceService';
import { memberService } from '../../services/memberService';
import { NOTIFICATION_EVENT } from '../../services/appNotificationService';
import { AttendanceRecord, AttendanceStatus } from '../../types/attendance';
import { Member } from '../../types/member';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Card } from '../../components/common/Card';
import { Table, Column } from '../../components/common/Table';
import { Input } from '../../components/common/Input';
import { useToast } from '../../context/ToastContext';
import { formatDate, formatPhone } from '../../utils/formatters';
import {
  computeAttendanceDashboardMetrics,
  formatAttendanceStatusLabel,
  formatDuration,
  formatTimeInTimezone,
  getDateStringInTimezone,
  getEffectiveAttendanceStatus,
} from '../../utils/attendanceUtils';
import { clsx } from 'clsx';

export const AttendancePage: React.FC = () => {
  const { currentGym, userProfile, isDemoMode } = useAuth();
  const { success, error, warning } = useToast();

  const [members, setMembers] = useState<Member[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [searchMemberQuery, setSearchMemberQuery] = useState('');
  const gymTimezone = currentGym?.timezone;
  const today = getDateStringInTimezone(new Date(), gymTimezone);

  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [statusFilter, setStatusFilter] = useState<'all' | AttendanceStatus>('all');
  const [loading, setLoading] = useState(true);
  const [processingMemberId, setProcessingMemberId] = useState<string | null>(null);
  const [actionOverlay, setActionOverlay] = useState<{
    type: 'check_in' | 'check_out';
    memberName: string;
    memberNumber: string;
    time: string;
    duration?: string;
  } | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Strict tenant resolution: never fall back to hardcoded default gym in live mode
  const gymId = (isDemoMode ? currentGym?.id : userProfile?.gymId || currentGym?.id) || '';

  const fetchData = async () => {
    if (!gymId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [mList, aList] = await Promise.all([
        memberService.getMembers(gymId),
        attendanceService.getAttendance(gymId),
      ]);
      setMembers(mList);
      setAttendance(aList);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    searchInputRef.current?.focus();
  }, [gymId]);

  useEffect(() => {
    searchInputRef.current?.focus();
  }, []);

  // Clear success animation after 2.5 seconds
  useEffect(() => {
    if (actionOverlay) {
      const timer = setTimeout(() => setActionOverlay(null), 2500);
      return () => clearTimeout(timer);
    }
  }, [actionOverlay]);

  const metrics = computeAttendanceDashboardMetrics(attendance, today, gymTimezone);

  // Find active session for a member (only one active session allowed per member per gym)
  const getActiveSessionForMember = (memberId: string): AttendanceRecord | undefined => {
    return attendance.find(
      (a) => a.memberId === memberId && getEffectiveAttendanceStatus(a, today) === 'checked_in'
    );
  };

  // Filtered members for the search dropdown
  const searchedMembers = searchMemberQuery.trim()
    ? members.filter(
        (m) =>
          m.fullName.toLowerCase().includes(searchMemberQuery.toLowerCase()) ||
          m.memberNumber.toLowerCase().includes(searchMemberQuery.toLowerCase()) ||
          m.phone.includes(searchMemberQuery)
      )
    : [];

  const staffName = userProfile?.displayName || 'Reception Desk';

  const handleCheckIn = async (member: Member) => {
    if (processingMemberId === member.id) return;

    // 1. Check if member's plan is expired or inactive
    if (member.status === 'expired') {
      warning(
        'Expired Membership',
        `${member.fullName}'s membership expired on ${formatDate(member.planExpiryDate)}. Please process a renewal.`
      );
      return;
    } else if (member.status === 'inactive') {
      warning('Inactive Account', `${member.fullName}'s account is marked as inactive.`);
      return;
    }

    // 2. Perform atomic check-in
    setProcessingMemberId(member.id);
    try {
      const created = await attendanceService.checkIn(gymId, member.id, staffName, gymTimezone);
      const checkInTimeDisplay = formatTimeInTimezone(created.checkInTime, gymTimezone);

      // Immediately update state
      setAttendance((prev) => [created, ...prev.filter((r) => r.id !== created.id)]);
      success(
        'Check-In Successful',
        `${member.fullName} (${member.memberNumber}) checked in at ${checkInTimeDisplay}.`
      );
      setActionOverlay({
        type: 'check_in',
        memberName: member.fullName,
        memberNumber: member.memberNumber,
        time: checkInTimeDisplay,
      });
      setSearchMemberQuery('');
      window.dispatchEvent(new CustomEvent(NOTIFICATION_EVENT));
      fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not complete check-in.';
      error('Check-in Warning', msg);
    } finally {
      setProcessingMemberId(null);
    }
  };

  const handleCheckOut = async (
    memberInfo: { id: string; fullName: string; memberNumber: string },
    activeSession?: AttendanceRecord
  ) => {
    if (processingMemberId === memberInfo.id) return;

    setProcessingMemberId(memberInfo.id);
    try {
      const updated = await attendanceService.checkOut(
        gymId,
        memberInfo.id,
        staffName,
        activeSession?.id,
        gymTimezone
      );
      const checkOutTimeDisplay = formatTimeInTimezone(updated.checkOutTime, gymTimezone);
      const durationDisplay = formatDuration(updated.durationMinutes);

      // Immediately update state
      setAttendance((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      success(
        'Check-Out Successful',
        `${memberInfo.fullName} checked out at ${checkOutTimeDisplay} (${durationDisplay}).`
      );
      setActionOverlay({
        type: 'check_out',
        memberName: memberInfo.fullName,
        memberNumber: memberInfo.memberNumber,
        time: checkOutTimeDisplay,
        duration: durationDisplay,
      });
      setSearchMemberQuery('');
      window.dispatchEvent(new CustomEvent(NOTIFICATION_EVENT));
      fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not complete check-out.';
      error('Check-out Error', msg);
    } finally {
      setProcessingMemberId(null);
    }
  };

  // Filter attendance log by date and status, sorted newest first
  const filteredAttendance = attendance
    .filter((a) => {
      if (selectedDate && a.date !== selectedDate) return false;
      if (statusFilter !== 'all' && getEffectiveAttendanceStatus(a, today) !== statusFilter) {
        return false;
      }
      return true;
    })
    .sort((a, b) => (b.checkInTime || '').localeCompare(a.checkInTime || ''));

  const columns: Column<AttendanceRecord>[] = [
    {
      key: 'memberName',
      header: 'Member Name',
      render: (a) => (
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[var(--brand-subtle)] border border-[var(--brand-primary)]/30 text-[var(--brand-primary)] flex items-center justify-center font-bold text-xs flex-shrink-0">
            {a.memberName.charAt(0)}
          </div>
          <span className="font-semibold text-[var(--text-primary)] leading-tight">
            {a.memberName}
          </span>
        </div>
      ),
      minWidth: '170px',
    },
    {
      key: 'memberNumber',
      header: 'Member Number',
      render: (a) => (
        <span className="text-xs font-mono font-medium text-[var(--text-secondary)]">
          {a.memberNumber}
        </span>
      ),
    },
    {
      key: 'checkInTime',
      header: 'Check-In Time',
      render: (a) => (
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
          <Clock className="w-3.5 h-3.5 text-[#10B981]" />
          <span>{formatTimeInTimezone(a.checkInTime, gymTimezone)}</span>
        </div>
      ),
    },
    {
      key: 'checkOutTime',
      header: 'Check-Out Time',
      render: (a) => (
        <div className="text-xs font-semibold text-[var(--text-primary)]">
          {a.checkOutTime ? (
            <span className="flex items-center gap-1.5">
              <LogOut className="w-3.5 h-3.5 text-[#7C3AED]" />
              {formatTimeInTimezone(a.checkOutTime, gymTimezone)}
            </span>
          ) : (
            <span className="text-[var(--text-muted)] font-normal">—</span>
          )}
        </div>
      ),
    },
    {
      key: 'durationMinutes',
      header: 'Total Duration',
      render: (a) => {
        const effStatus = getEffectiveAttendanceStatus(a, today);
        return effStatus === 'checked_out' ? (
          <span className="text-xs font-semibold text-[#171827] bg-[#F8F9FC] px-2 py-0.5 rounded-md border border-[#E8EAF1]">
            {formatDuration(a.durationMinutes)}
          </span>
        ) : (
          <span className="text-[11px] font-medium text-[#027A48] italic">In progress</span>
        );
      },
    },
    {
      key: 'status',
      header: 'Attendance Status',
      render: (a) => {
        const effStatus = getEffectiveAttendanceStatus(a, today);
        return (
          <Badge variant={effStatus} dot>
            {formatAttendanceStatusLabel(effStatus)}
          </Badge>
        );
      },
    },
    {
      key: 'checkedInBy',
      header: 'Desk Staff',
      render: (a) => (
        <div className="text-xs text-[var(--text-muted)]">
          <span>{a.checkedInBy || 'Front Desk'}</span>
          {a.checkedOutBy && a.checkedOutBy !== a.checkedInBy && (
            <span className="block text-[10px] text-[#98A2B3]">Out: {a.checkedOutBy}</span>
          )}
        </div>
      ),
      hideOnMobile: true,
    },
    {
      key: 'actions',
      header: 'Action',
      render: (a) => {
        const effStatus = getEffectiveAttendanceStatus(a, today);
        if (effStatus !== 'checked_in') {
          return <span className="text-[11px] text-[#98A2B3]">Completed</span>;
        }
        return (
          <Button
            size="sm"
            variant="outline"
            onClick={(e) => {
              e.stopPropagation();
              handleCheckOut(
                { id: a.memberId, fullName: a.memberName, memberNumber: a.memberNumber },
                a
              );
            }}
            disabled={processingMemberId === a.memberId}
            leftIcon={<LogOut className="w-3.5 h-3.5 text-[#D97706]" />}
            className="text-xs border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] hover:bg-[#FEF3C7]"
          >
            Check Out
          </Button>
        );
      },
    },
  ];

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && searchMemberQuery.trim()) {
      const match = searchedMembers[0];
      if (match) {
        const activeSession = getActiveSessionForMember(match.id);
        if (activeSession) {
          handleCheckOut(match, activeSession);
        } else {
          handleCheckIn(match);
        }
      }
    }
    if (e.key === 'Escape') {
      setSearchMemberQuery('');
      searchInputRef.current?.blur();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">
            Front Desk Attendance
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Rapid reception check-in, check-out &amp; live floor occupancy for {currentGym?.name}
          </p>
        </div>

        {/* Date Filter + Live Occupancy Pill */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-[var(--bg-card)] px-3 py-1.5 rounded-xl border border-[var(--border-primary)] shadow-sm text-xs">
            <Calendar className="w-4 h-4 text-[var(--text-muted)]" />
            <span className="text-[var(--text-secondary)] font-medium">Date:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="text-[var(--text-primary)] bg-transparent font-semibold focus:outline-none"
              aria-label="Filter attendance by date"
            />
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate('')}
                className="text-[11px] text-[#7C3AED] hover:underline font-medium ml-1 cursor-pointer"
              >
                All
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#027A48] text-xs font-medium">
            <Activity className="w-3.5 h-3.5" />
            <span>
              Inside Now: <strong>{metrics.currentlyInsideCount}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Real-time Front Desk KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4" variant="default">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                Today&apos;s Total Visits
              </p>
              <p className="text-2xl font-extrabold text-[var(--text-primary)] mt-1">
                {metrics.totalVisitsToday}
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[#F3EEFF] flex items-center justify-center text-[#7C3AED]">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>
        </Card>

        <Card className="p-4" variant="default">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                Currently Inside Gym
              </p>
              <p className="text-2xl font-extrabold text-[#027A48] mt-1">
                {metrics.currentlyInsideCount}
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[#ECFDF5] flex items-center justify-center text-[#059669]">
              <Activity className="w-4 h-4" />
            </div>
          </div>
        </Card>

        <Card className="p-4" variant="default">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                Completed Sessions
              </p>
              <p className="text-2xl font-extrabold text-[var(--text-primary)] mt-1">
                {metrics.completedSessionsToday}
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[#F3EEFF] flex items-center justify-center text-[#7C3AED]">
              <CheckCheck className="w-4 h-4" />
            </div>
          </div>
        </Card>

        <Card className="p-4" variant="default">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                Unique Members Today
              </p>
              <p className="text-2xl font-extrabold text-[var(--text-primary)] mt-1">
                {metrics.uniqueMembersToday}
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] flex items-center justify-center text-[#175CD3]">
              <Users className="w-4 h-4" />
            </div>
          </div>
        </Card>
      </div>

      {/* Reception Fast Check-in / Check-out Terminal */}
      <Card variant="elevated" noPadding overflowHidden={false} className="relative">
        {/* Success Animation Overlay */}
        {actionOverlay && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-white/90 backdrop-blur-sm animate-fade-in rounded-2xl">
            <div className="text-center p-6 animate-scale-in">
              <div
                className={clsx(
                  'w-16 h-16 mx-auto mb-3 rounded-full flex items-center justify-center animate-bounce border',
                  actionOverlay.type === 'check_in'
                    ? 'bg-[#ECFDF5] border-[#A7F3D0]'
                    : 'bg-[#F3EEFF] border-[#DDD6FE]'
                )}
              >
                {actionOverlay.type === 'check_in' ? (
                  <CheckCircle2 className="w-8 h-8 text-[#059669]" />
                ) : (
                  <LogOut className="w-8 h-8 text-[#7C3AED]" />
                )}
              </div>
              <h3 className="text-lg font-bold text-[#171827] mb-1">
                {actionOverlay.type === 'check_in'
                  ? 'Checked In Successfully'
                  : 'Checked Out Successfully'}
              </h3>
              <p className="text-sm text-[#475467] mb-0.5">{actionOverlay.memberName}</p>
              <p className="text-xs text-[#667085] font-mono">{actionOverlay.memberNumber}</p>
              <p className="text-xs text-[#98A2B3] mt-1">
                {actionOverlay.time}
                {actionOverlay.duration ? ` • Duration: ${actionOverlay.duration}` : ''}
              </p>
            </div>
          </div>
        )}

        <div className="px-5 py-3 border-b border-[#E8EAF1] bg-[#FAFAFC] flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#7C3AED]">
            <UserCheck className="w-4 h-4 text-[#7C3AED]" />
            <span>Fast Check-in Terminal • Check-In &amp; Check-Out</span>
          </div>
          <span className="text-xs text-[#667085]">
            Today&apos;s Visits: <strong className="text-[#7C3AED] font-bold">{metrics.totalVisitsToday}</strong>
          </span>
        </div>

        <div className="p-4 sm:p-5">
          <div className="max-w-xl mx-auto space-y-3">
            <Input
              ref={searchInputRef}
              type="text"
              value={searchMemberQuery}
              onChange={(e) => setSearchMemberQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Search member by name, member number (e.g. YF-1001), or phone..."
              leftIcon={<Search className="w-4 h-4 text-[#667085]" />}
              rightElement={
                searchMemberQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchMemberQuery('')}
                    className="p-1 text-[#667085] hover:text-[#171827] transition-colors cursor-pointer"
                    aria-label="Clear search"
                  >
                    <XCircle className="w-4 h-4" />
                  </button>
                )
              }
              className="text-sm py-2.5"
              autoFocus
            />

            {/* Instant Search Results */}
            {searchMemberQuery.trim() && (
              <div className="bg-white rounded-xl border border-[#E8EAF1] shadow-md max-h-80 overflow-y-auto divide-y divide-[#E8EAF1] animate-fade-in">
                {searchedMembers.length === 0 ? (
                  <div className="p-4 text-center text-xs text-[#667085]">
                    No registered members match &ldquo;{searchMemberQuery}&rdquo;.
                  </div>
                ) : (
                  searchedMembers.map((member) => {
                    const activeSession = getActiveSessionForMember(member.id);
                    const isCheckedIn = Boolean(activeSession);
                    const isProcessing = processingMemberId === member.id;

                    return (
                      <div
                        key={member.id}
                        className="w-full p-3 hover:bg-[#F8F9FC] flex items-center justify-between transition-colors text-xs gap-3"
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-[#F3EEFF] border border-[#7C3AED]/20 text-[#7C3AED] flex items-center justify-center font-bold text-xs flex-shrink-0">
                            {member.fullName.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-[#171827] text-sm truncate">
                                {member.fullName}
                              </span>
                              <Badge variant={member.status} size="sm">
                                {member.status}
                              </Badge>
                              {isCheckedIn && activeSession && (
                                <Badge variant="checked_in" size="sm" dot>
                                  Checked In • {formatTimeInTimezone(activeSession.checkInTime, gymTimezone)}
                                </Badge>
                              )}
                            </div>
                            <p className="text-[#667085] font-mono mt-0.5 truncate">
                              {member.memberNumber} • {formatPhone(member.phone)} •{' '}
                              {member.activePlanName || 'No Plan'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-shrink-0">
                          {isCheckedIn && activeSession ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isProcessing}
                              onClick={() => handleCheckOut(member, activeSession)}
                              leftIcon={<LogOut className="w-3.5 h-3.5 text-[#D97706]" />}
                              className="border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] hover:bg-[#FEF3C7] font-semibold"
                            >
                              {isProcessing ? 'Checking Out...' : 'Check Out'}
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isProcessing}
                              onClick={() => handleCheckIn(member)}
                              leftIcon={<ArrowRight className="w-3.5 h-3.5 text-[#7C3AED]" />}
                              className="border-[#7C3AED]/25 bg-[#F3EEFF] text-[#7C3AED] hover:bg-[#EDE9FE] font-semibold"
                            >
                              {isProcessing ? 'Checking In...' : 'Check In'}
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* Keyboard Shortcuts Hint */}
            <div className="p-2.5 rounded-lg bg-[#F8F9FC] border border-[#E8EAF1] text-[11px] text-[#667085]">
              <div className="flex flex-wrap items-center justify-center gap-4">
                <span className="flex items-center gap-1.5">
                  <kbd className="px-1.5 py-0.5 bg-white border border-[#E8EAF1] rounded text-[10px] font-mono text-[#171827] shadow-xs">
                    Enter
                  </kbd>
                  <span>Quick check-in / check-out first match</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <kbd className="px-1.5 py-0.5 bg-white border border-[#E8EAF1] rounded text-[10px] font-mono text-[#171827] shadow-xs">
                    Esc
                  </kbd>
                  <span>Clear search</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Attendance History Table with Date, Member, and Status Filters */}
      <Card
        variant="elevated"
        title={
          !selectedDate
            ? 'All Attendance Sessions'
            : selectedDate === today
            ? "Today's Attendance Log"
            : `Attendance Log for ${formatDate(selectedDate)}`
        }
        subtitle={`${filteredAttendance.length} session${filteredAttendance.length !== 1 ? 's' : ''}`}
        action={
          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | AttendanceStatus)}
              aria-label="Filter by attendance status"
              className="text-xs font-medium text-[#171827] bg-white border border-[#E8EAF1] rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/20"
            >
              <option value="all">All Statuses</option>
              <option value="checked_in">Checked In</option>
              <option value="checked_out">Checked Out</option>
            </select>
          </div>
        }
      >
        <Table
          data={filteredAttendance}
          columns={columns}
          keyExtractor={(a) => a.id}
          isLoading={loading}
          searchable={true}
          searchPlaceholder="Filter list by member name or number..."
          searchFilter={(a, q) =>
            a.memberName.toLowerCase().includes(q) ||
            a.memberNumber.toLowerCase().includes(q)
          }
          emptyTitle={
            !selectedDate
              ? 'No attendance sessions recorded yet'
              : selectedDate === today
              ? 'No check-ins recorded today yet'
              : `No attendance recorded for ${formatDate(selectedDate)}`
          }
          emptyDescription="Members checking in and out at the front desk will appear here automatically."
          stickyHeader
          hoverable
          showRowNumbers
        />
      </Card>
    </div>
  );
};
