import React, { useState, useEffect } from 'react';
import { UserCog, Plus, Search, Edit2, Shield, Mail, Phone, Award } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { staffService } from '../../services/staffService';
import { StaffMember } from '../../types/staff';
import { Table, Column } from '../../components/common/Table';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { AddEditStaffModal } from './AddEditStaffModal';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDate, formatPhone } from '../../utils/formatters';

export const StaffList: React.FC = () => {
  const { currentGym, userProfile, isDemoMode } = useAuth();
  const { success, error } = useToast();

  const isTrainer = userProfile?.role === 'trainer';

  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null);

  // Strict tenant resolution: never fall back to hardcoded default gym in live mode
  const gymId = (isDemoMode ? currentGym?.id : userProfile?.gymId || currentGym?.id) || '';

  const fetchStaff = async () => {
    if (isTrainer) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await staffService.getStaff(gymId);
      setStaff(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStaff();
  }, [gymId, isTrainer]);

  const handleSaveStaff = async (data: Partial<StaffMember>) => {
    if (isTrainer) {
      error('403 Forbidden', 'Trainers are not authorized to manage staff records.');
      return;
    }
    try {
      if (selectedStaff) {
        await staffService.updateStaff(gymId, selectedStaff.id, data);
        success('Staff Updated', `${data.fullName} profile updated.`);
      } else {
        await staffService.addStaff(gymId, data as any);
        success('Staff Added', `${data.fullName} added to ${currentGym?.name} staff team.`);
      }
      fetchStaff();
    } catch (err) {
      error('Failed', 'Could not save staff member.');
    }
  };

  const columns: Column<StaffMember>[] = [
    {
      key: 'fullName',
      header: 'Staff Member',
      render: (s) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-[#F3EEFF] border border-[#7C3AED]/30 text-[#7C3AED] flex items-center justify-center font-bold text-xs shadow-xs">
            {s.fullName.charAt(0)}
          </div>
          <div>
            <p className="font-semibold text-[#171827] leading-tight">{s.fullName}</p>
            <p className="text-[11px] text-[#667085] mt-0.5">{s.designation}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (s) => (
        <span className="inline-block px-2.5 py-0.5 rounded text-xs font-semibold uppercase tracking-wider bg-[#F8F9FC] border border-[#E8EAF1] text-[#344054]">
          {s.role}
        </span>
      ),
    },
    {
      key: 'contact',
      header: 'Contact',
      render: (s) => (
        <div className="text-xs">
          <p className="text-[#344054] font-medium">{formatPhone(s.phone)}</p>
          <p className="text-[#667085] text-[11px]">{s.email}</p>
        </div>
      ),
    },
    {
      key: 'specialization',
      header: 'Specialization',
      render: (s) => (
        <span className="text-xs text-[#475467]">{s.specialization || 'General Operations'}</span>
      ),
    },
    {
      key: 'salary',
      header: 'Compensation',
      render: (s) => (
        <span className="text-xs font-semibold text-[#171827]">
          {s.salary ? formatCurrency(s.salary) : '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (s) => (
        <Badge variant={s.isActive ? 'active' : 'inactive'}>
          {s.isActive ? 'On Duty' : 'Inactive'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      className: 'text-right',
      render: (s) => (
        <button
          onClick={() => {
            setSelectedStaff(s);
            setIsModalOpen(true);
          }}
          className="p-1.5 text-xs font-semibold text-[#7C3AED] hover:text-[#6D28D9] hover:bg-[#F3EEFF] rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer"
        >
          <Edit2 className="w-3.5 h-3.5" />
          <span>Edit</span>
        </button>
      ),
    },
  ];

  if (isTrainer) {
    return (
      <div className="p-8 text-center bg-white rounded-2xl border border-[#E8EAF1] shadow-sm max-w-lg mx-auto my-12">
        <div className="w-12 h-12 bg-[#FEF2F2] text-[#DC2626] rounded-xl flex items-center justify-center mx-auto mb-4 font-bold text-lg border border-[#FECACA]">
          403
        </div>
        <h2 className="text-lg font-bold text-[#171827] mb-1">Access Restricted</h2>
        <p className="text-xs text-[#667085] mb-4">
          Trainers are not authorized to view, create, or manage staff and coach directories.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#171827] tracking-tight">Staff & Coaches</h2>
          <p className="text-xs text-[#667085] mt-0.5">
            Operational personnel and certified coaches at {currentGym?.name} ({staff.length} staff)
          </p>
        </div>
        <Button
          onClick={() => {
            setSelectedStaff(null);
            setIsModalOpen(true);
          }}
          leftIcon={<Plus className="w-4 h-4" />}
        >
          Add Staff Member
        </Button>
      </div>

      <Table
        data={staff}
        columns={columns}
        keyExtractor={(s) => s.id}
        isLoading={loading}
        searchable={true}
        searchPlaceholder="Search staff by name or designation..."
        searchFilter={(s, q) =>
          s.fullName.toLowerCase().includes(q) ||
          s.designation.toLowerCase().includes(q) ||
          s.phone.includes(q)
        }
        emptyTitle="No staff registered"
        emptyDescription="Add trainers and front desk receptionists."
        emptyActionLabel="Add First Staff"
        onEmptyAction={() => {
          setSelectedStaff(null);
          setIsModalOpen(true);
        }}
      />

      <AddEditStaffModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveStaff}
        staff={selectedStaff}
      />
    </div>
  );
};
