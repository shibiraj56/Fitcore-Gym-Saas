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
  const { currentGym } = useAuth();
  const { success, error } = useToast();

  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null);

  const gymId = currentGym?.id || 'young-fitness';

  const fetchStaff = async () => {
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
  }, [gymId]);

  const handleSaveStaff = async (data: Partial<StaffMember>) => {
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
          <div className="w-8 h-8 rounded-full bg-navy-900 text-white flex items-center justify-center font-bold text-xs">
            {s.fullName.charAt(0)}
          </div>
          <div>
            <p className="font-semibold text-navy-900 leading-tight">{s.fullName}</p>
            <p className="text-[11px] text-navy-500 mt-0.5">{s.designation}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (s) => (
        <span className="inline-block px-2.5 py-0.5 rounded text-xs font-semibold uppercase tracking-wider bg-surface-bg border border-surface-border text-navy-800">
          {s.role}
        </span>
      ),
    },
    {
      key: 'contact',
      header: 'Contact',
      render: (s) => (
        <div className="text-xs">
          <p className="text-navy-800 font-medium">{formatPhone(s.phone)}</p>
          <p className="text-navy-500 text-[11px]">{s.email}</p>
        </div>
      ),
    },
    {
      key: 'specialization',
      header: 'Specialization',
      render: (s) => (
        <span className="text-xs text-navy-700">{s.specialization || 'General Operations'}</span>
      ),
    },
    {
      key: 'salary',
      header: 'Compensation',
      render: (s) => (
        <span className="text-xs font-semibold text-navy-800">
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
          className="p-1.5 text-xs font-semibold text-navy-600 hover:text-navy-900 hover:bg-surface-hover rounded-lg transition-colors inline-flex items-center gap-1"
        >
          <Edit2 className="w-3.5 h-3.5" />
          <span>Edit</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-navy-900 tracking-tight">Staff & Coaches</h2>
          <p className="text-xs text-navy-500 mt-0.5">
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
