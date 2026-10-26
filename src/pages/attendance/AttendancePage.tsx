import React, { useState, useEffect } from 'react';
import {
  UserCheck,
  Search,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Calendar,
  XCircle,
  Filter,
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
import { useToast } from '../../context/ToastContext';
import { formatDate, formatTime, formatPhone } from '../../utils/formatters';

export const AttendancePage: React.FC = () => {
  const { currentGym, userProfile, isDemoMode } = useAuth();
  const { success, error, warning } = useToast();

  const [members, setMembers] = useState<Member[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [searchMemberQuery, setSearchMemberQuery] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(true);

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
  }, [gymId]);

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
    } else if (member.status === 'inactive') {
      warning('Inactive Account', `${member.fullName}'s account is marked as inactive.`);
    }

    // 2. Perform check-in
    try {
      await attendanceService.checkIn(
        gymId,
        member.id,
        userProfile?.displayName || 'Reception Desk'
      );
      success(
        'Check-In Successful',
        `${member.fullName} (${member.memberNumber}) checked in at ${formatTime(new Date().toISOString())}.`
      );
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
          <div className="w-8 h-8 rounded-full bg-brand-500/20 border border-brand-500/40 text-brand-300 flex items-center justify-center font-bold text-xs shadow-violet-subtle">
            {a.memberName.charAt(0)}
          </div>
          <div>
            <p className="font-semibold text-white leading-tight">{a.memberName}</p>
            <p className="text-[11px] text-navy-400 font-mono mt-0.5">{a.memberNumber}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'checkInTime',
      header: 'Entry Time',
      render: (a) => (
        <div className="flex items-center gap-1.5 text-xs font-semibold text-navy-200">
          <Clock className="w-3.5 h-3.5 text-navy-400" />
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
        <span className="text-xs text-navy-400">{a.checkedInBy || 'Front Desk'}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Front Desk Attendance</h2>
          <p className="text-xs text-navy-400 mt-0.5">
            Rapid reception check-in and access control for {currentGym?.name}
          </p>
        </div>

        {/* Date Filter */}
        <div className="flex items-center gap-2 bg-surface-card px-3 py-1.5 rounded-xl border border-surface-border shadow-subtle text-xs">
          <Calendar className="w-4 h-4 text-navy-400" />
          <span className="text-navy-300 font-medium">Date:</span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="text-white bg-transparent font-semibold focus:outline-none"
          />
        </div>
      </div>

      {/* Reception Fast Check-in Terminal */}
      <div className="bg-surface-card border border-surface-border rounded-2xl p-6 shadow-subtle">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-300">
            <UserCheck className="w-4 h-4 text-brand-400" />
            <span>Fast Check-in Terminal</span>
          </div>
          <span className="text-xs text-navy-400">
            Today's Check-ins: <strong className="text-brand-400">{todayRecords.length}</strong>
          </span>
        </div>

        <div className="relative">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-navy-400" />
            <input
              type="text"
              value={searchMemberQuery}
              onChange={(e) => setSearchMemberQuery(e.target.value)}
              placeholder="Search member by name, member number (e.g. YF-1001), or phone..."
              className="w-full pl-12 pr-4 py-3 text-sm rounded-xl border border-surface-border bg-surface-elevated focus:bg-[#201D2B] text-white placeholder:text-navy-500 focus:outline-none focus:ring-2 focus:ring-brand-500 transition-all shadow-inner"
              autoFocus
            />
          </div>

          {/* Instant Search Results Dropdown */}
          {searchMemberQuery.trim() && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-[#201D2B] rounded-xl border border-surface-border shadow-dropdown z-30 max-h-72 overflow-y-auto divide-y divide-surface-border">
              {searchedMembers.length === 0 ? (
                <div className="p-4 text-center text-xs text-navy-400">
                  No registered members match "{searchMemberQuery}".
                </div>
              ) : (
                searchedMembers.map((member) => {
                  const alreadyCheckedIn = todayRecords.some((a) => a.memberId === member.id);
                  return (
                    <div
                      key={member.id}
                      className="p-3 hover:bg-[#292536] flex items-center justify-between transition-colors text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-brand-500/20 text-brand-300 flex items-center justify-center font-bold text-xs">
                          {member.fullName.charAt(0)}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white text-sm">{member.fullName}</span>
                            <Badge variant={member.status}>{member.status}</Badge>
                          </div>
                          <p className="text-navy-400 font-mono mt-0.5">
                            {member.memberNumber} • {formatPhone(member.phone)} • {member.activePlanName || 'No Plan'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {alreadyCheckedIn ? (
                          <span className="text-xs text-emerald-400 font-medium px-2 py-1 bg-emerald-500/15 rounded-lg border border-emerald-500/30">
                            Already In Today
                          </span>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => handleCheckIn(member)}
                            leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                          >
                            Check In
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>

      {/* Attendance History Table */}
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
        emptyTitle={`No attendance recorded for ${formatDate(selectedDate)}`}
        emptyDescription="Members checking in at the front desk will appear here automatically."
      />
    </div>
  );
};
