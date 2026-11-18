import React, { useState, useEffect, useRef } from 'react';
import {
  UserCheck,
  Search,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Calendar,
  XCircle,
  Filter,
  Check,
  ArrowRight,
  Users,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { attendanceService } from '../../services/attendanceService';
import { memberService } from '../../services/memberService';
import { AttendanceRecord } from '../../types/attendance';
import { Member } from '../../types/member';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Card } from '../../components/common/Card';
import { Table, Column } from '../../components/common/Table';
import { Input } from '../../components/common/Input';
import { useToast } from '../../context/ToastContext';
import { formatDate, formatTime, formatPhone } from '../../utils/formatters';
import { clsx } from 'clsx';

export const AttendancePage: React.FC = () => {
  const { currentGym, userProfile, isDemoMode } = useAuth();
  const { success, error, warning } = useToast();

  const [members, setMembers] = useState<Member[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [searchMemberQuery, setSearchMemberQuery] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(true);
  const [checkInSuccess, setCheckInSuccess] = useState<{ member: Member; time: string } | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Strict tenant resolution: never fall back to hardcoded default gym in live mode
  const gymId = (isDemoMode ? currentGym?.id : userProfile?.gymId || currentGym?.id) || '';

  const fetchData = async () => {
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
    // Focus search input on mount
    searchInputRef.current?.focus();
  }, [gymId]);

  // Auto-focus search input when component updates
  useEffect(() => {
    searchInputRef.current?.focus();
  }, []);

  // Clear success animation after 3 seconds
  useEffect(() => {
    if (checkInSuccess) {
      const timer = setTimeout(() => setCheckInSuccess(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [checkInSuccess]);

  const today = new Date().toISOString().split('T')[0];
  const todayRecords = attendance.filter((a) => a.date === today);

  // Filtered members for the search dropdown
  const searchedMembers = searchMemberQuery.trim()
    ? members.filter(
        (m) =>
          m.fullName.toLowerCase().includes(searchMemberQuery.toLowerCase()) ||
          m.memberNumber.toLowerCase().includes(searchMemberQuery.toLowerCase()) ||
          m.phone.includes(searchMemberQuery)
      )
    : [];

  const handleCheckIn = async (member: Member) => {
    // 1. Check if member's plan is expired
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

    // 2. Perform check-in
    try {
      await attendanceService.checkIn(
        gymId,
        member.id,
        userProfile?.displayName || 'Reception Desk'
      );
      const checkInTime = formatTime(new Date().toISOString());
      success(
        'Check-In Successful',
        `${member.fullName} (${member.memberNumber}) checked in at ${checkInTime}.`
      );

      // Show success animation
      setCheckInSuccess({ member, time: checkInTime });
      setSearchMemberQuery('');
      fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not complete check-in.';
      error('Check-in Warning', msg);
    }
  };

  // Filter attendance by selected date
  const filteredAttendanceByDate = attendance.filter((a) => a.date === selectedDate);

  const columns: Column<AttendanceRecord>[] = [
    {
      key: 'memberName',
      header: 'Member Name',
      render: (a) => (
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[var(--brand-subtle)] border border-[var(--brand-primary)]/30 text-[var(--brand-primary)] flex items-center justify-center font-bold text-xs shadow-[0_0_20px_var(--brand-glow)]">
            {a.memberName.charAt(0)}
          </div>
          <div>
            <p className="font-semibold text-[var(--text-primary)] leading-tight">{a.memberName}</p>
            <p className="text-[11px] text-[var(--text-muted)] font-mono mt-0.5">{a.memberNumber}</p>
          </div>
        </div>
      ),
      minWidth: '200px',
    },
    {
      key: 'checkInTime',
      header: 'Entry Time',
      render: (a) => (
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
          <Clock className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          <span>{formatTime(a.checkInTime)}</span>
        </div>
      ),
    },
    {
      key: 'membershipStatus',
      header: 'Pass Status At Entry',
      render: (a) => (
        <Badge variant={a.membershipStatus as any}>{a.membershipStatus}</Badge>
      ),
    },
    {
      key: 'checkedInBy',
      header: 'Desk Staff',
      render: (a) => (
        <span className="text-xs text-[var(--text-muted)]">{a.checkedInBy || 'Front Desk'}</span>
      ),
      hideOnMobile: true,
    },
  ];

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && searchMemberQuery.trim()) {
      const match = searchedMembers[0];
      if (match && !todayRecords.some((a) => a.memberId === match.id)) {
        handleCheckIn(match);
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
          <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">Front Desk Attendance</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Rapid reception check-in and access control for {currentGym?.name}
          </p>
        </div>

        {/* Date Filter + Today's Count */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-[var(--bg-card)] px-3 py-1.5 rounded-xl border border-[var(--border-primary)] shadow-sm text-xs">
            <Calendar className="w-4 h-4 text-[var(--text-muted)]" />
            <span className="text-[var(--text-secondary)] font-medium">Date:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="text-[var(--text-primary)] bg-transparent font-semibold focus:outline-none"
            />
          </div>
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--brand-subtle)] border border-[var(--brand-primary)]/30 text-[var(--brand-primary)] text-xs font-medium shadow-[0_0_15px_rgba(139,92,246,0.15)]">
            <Users className="w-3.5 h-3.5" />
            <span>Today: <strong>{todayRecords.length}</strong> check-ins</span>
          </div>
        </div>
      </div>

      {/* Reception Fast Check-in Terminal */}
      <Card variant="elevated" className="relative overflow-hidden">
        {/* Success Animation Overlay */}
        {checkInSuccess && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-[var(--bg-app)]/90 backdrop-blur-sm animate-fade-in">
            <div className="text-center p-8 animate-scale-in">
              <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-[var(--success-bg)] border border-[var(--success-border)] flex items-center justify-center animate-bounce">
                <CheckCircle2 className="w-10 h-10 text-[var(--success-main)]" />
              </div>
              <h3 className="text-xl font-bold text-[var(--text-primary)] mb-1">Checked In Successfully</h3>
              <p className="text-[var(--text-secondary)] mb-0.5">{checkInSuccess.member.fullName}</p>
              <p className="text-xs text-[var(--text-muted)] font-mono">{checkInSuccess.member.memberNumber}</p>
              <p className="text-xs text-[var(--text-muted)] mt-1">{checkInSuccess.time}</p>
            </div>
          </div>
        )}

        <div className="p-6 border-b border-[var(--border-primary)] flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--brand-primary)]">
            <UserCheck className="w-4 h-4 text-[var(--brand-primary)]" />
            <span>Fast Check-in Terminal</span>
          </div>
          <span className="text-xs text-[var(--text-muted)]">
            Today's Check-ins: <strong className="text-[var(--brand-primary)]">{todayRecords.length}</strong>
          </span>
        </div>

        <div className="p-6">
          <div className="relative max-w-xl mx-auto">
            <Input
              ref={searchInputRef}
              type="text"
              value={searchMemberQuery}
              onChange={(e) => setSearchMemberQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Search member by name, member number (e.g. YF-1001), or phone..."
              leftIcon={<Search className="w-5 h-5 text-[var(--text-muted)]" />}
              rightElement={
                searchMemberQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchMemberQuery('')}
                    className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                    aria-label="Clear search"
                  >
                    <XCircle className="w-5 h-5" />
                  </button>
                )
              }
              className="text-base py-4"
              autoFocus
            />

            {/* Instant Search Results Dropdown */}
            {searchMemberQuery.trim() && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl border border-[#E8EAF1] shadow-[0_10px_25px_rgba(16,24,40,0.1)] z-30 max-h-80 overflow-y-auto divide-y divide-[#E8EAF1] animate-fade-in">
                {searchedMembers.length === 0 ? (
                  <div className="p-4 text-center text-xs text-[#667085]">
                    No registered members match &ldquo;{searchMemberQuery}&rdquo;.
                  </div>
                ) : (
                  searchedMembers.map((member) => {
                    const alreadyCheckedIn = todayRecords.some((a) => a.memberId === member.id);
                    return (
                      <button
                        key={member.id}
                        onClick={() => handleCheckIn(member)}
                        disabled={alreadyCheckedIn}
                        className={clsx(
                          'w-full p-3 hover:bg-[#F8F9FC] flex items-center justify-between transition-colors text-xs text-left',
                          alreadyCheckedIn && 'opacity-60 cursor-not-allowed'
                        )}
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-[#F3EEFF] border border-[#7C3AED]/20 text-[#7C3AED] flex items-center justify-center font-bold text-xs flex-shrink-0">
                            {member.fullName.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-[#171827] text-sm truncate">{member.fullName}</span>
                              <Badge variant={member.status} size="sm">{member.status}</Badge>
                            </div>
                            <p className="text-[#667085] font-mono mt-0.5 truncate">
                              {member.memberNumber} • {formatPhone(member.phone)} • {member.activePlanName || 'No Plan'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 ml-3">
                          {alreadyCheckedIn ? (
                            <span className="text-xs text-[#027A48] font-medium px-2 py-1 bg-[#ECFDF5] rounded-lg border border-[#D1FADF] flex items-center gap-1">
                              <Check className="w-3 h-3" />
                              Already In Today
                            </span>
                          ) : (
                            <span className="text-xs font-semibold text-[#7C3AED] flex items-center gap-1">
                              <ArrowRight className="w-3.5 h-3.5" />
                              Check In
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}

            {/* Keyboard Shortcuts Hint */}
            <div className="mt-4 p-3 rounded-lg bg-[#F8F9FC] border border-[#E8EAF1] text-[11px] text-[#667085]">
              <div className="flex flex-wrap items-center justify-center gap-4">
                <span className="flex items-center gap-1.5">
                  <kbd className="px-1.5 py-0.5 bg-white border border-[#E8EAF1] rounded text-[10px] font-mono text-[#171827]">Enter</kbd>
                  <span>Quick check-in first match</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <kbd className="px-1.5 py-0.5 bg-white border border-[#E8EAF1] rounded text-[10px] font-mono text-[#171827]">Esc</kbd>
                  <span>Clear search</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <kbd className="px-1.5 py-0.5 bg-white border border-[#E8EAF1] rounded text-[10px] font-mono text-[#171827]">Tab</kbd>
                  <span>Navigate results</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Attendance History Table */}
      <Card variant="elevated"
        title={selectedDate === today ? "Today's Attendance Log" : `Attendance Log for ${formatDate(selectedDate)}`}
        subtitle={`${filteredAttendanceByDate.length} record${filteredAttendanceByDate.length !== 1 ? 's' : ''}`}
      >
        <Table
          data={filteredAttendanceByDate}
          columns={columns}
          keyExtractor={(a) => a.id}
          isLoading={loading}
          searchable={true}
          searchPlaceholder="Filter list by member name or ID..."
          searchFilter={(a, q) =>
            a.memberName.toLowerCase().includes(q) ||
            a.memberNumber.toLowerCase().includes(q)
          }
          emptyTitle={selectedDate === today ? "No check-ins recorded today yet" : `No attendance recorded for ${formatDate(selectedDate)}`}
          emptyDescription="Members checking in at the front desk will appear here automatically."
          stickyHeader
          hoverable
          showRowNumbers
        />
      </Card>

      {/* Today's Stats Summary */}
      {selectedDate === today && todayRecords.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-4" variant="default">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Peak Hour</p>
                <p className="text-lg font-bold text-[var(--text-primary)] mt-1">
                  {(() => {
                    const hours = todayRecords.map(r => new Date(r.checkInTime).getHours());
                    const counts: Record<number, number> = {};
                    hours.forEach(h => counts[h] = (counts[h] || 0) + 1);
                    const peak = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
                    return peak ? `${peak[0]}:00 - ${peak[0]+1}:00 (${peak[1]} check-ins)` : '—';
                  })()}
                </p>
              </div>
              <Clock className="w-8 h-8 text-[var(--brand-primary)]/30" />
            </div>
          </Card>

          <Card className="p-4" variant="default">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Unique Members</p>
                <p className="text-lg font-bold text-[var(--text-primary)] mt-1">
                  {new Set(todayRecords.map(r => r.memberId)).size}
                </p>
              </div>
              <Users className="w-8 h-8 text-[var(--success-main)]/30" />
            </div>
          </Card>

          <Card className="p-4" variant="default">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Avg. Check-in Time</p>
                <p className="text-lg font-bold text-[var(--text-primary)] mt-1">
                  {(() => {
                    if (todayRecords.length === 0) return '—';
                    const times = todayRecords.map(r => {
                      const d = new Date(r.checkInTime);
                      return d.getHours() * 60 + d.getMinutes();
                    });
                    const avg = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
                    const h = Math.floor(avg / 60);
                    const m = avg % 60;
                    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
                  })()}
                </p>
              </div>
              <TrendingUp className="w-8 h-8 text-[var(--brand-primary)]/30" />
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};