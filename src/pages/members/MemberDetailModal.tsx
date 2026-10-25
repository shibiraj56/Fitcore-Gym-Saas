import React from 'react';
import {
  User,
  Phone,
  Mail,
  Calendar,
  CreditCard,
  Heart,
  Clock,
  ShieldAlert,
  Edit2,
  Trash2,
  PlusCircle,
  CheckCircle2,
} from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Member } from '../../types/member';
import { formatDate, formatPhone, getDaysUntilExpiry } from '../../utils/formatters';

interface MemberDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  member: Member | null;
  onEdit: (member: Member) => void;
  onDelete: (memberId: string) => void;
  onCheckIn: (memberId: string) => void;
  onRenew: (member: Member) => void;
}

export const MemberDetailModal: React.FC<MemberDetailModalProps> = ({
  isOpen,
  onClose,
  member,
  onEdit,
  onDelete,
  onCheckIn,
  onRenew,
}) => {
  if (!member) return null;

  const daysUntilExpiry = getDaysUntilExpiry(member.planExpiryDate);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={member.fullName}
      description={`Member ID: ${member.memberNumber} • Registered on ${formatDate(member.joinDate)}`}
      size="lg"
      footer={
        <div className="flex items-center justify-between w-full">
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              if (window.confirm(`Are you sure you want to remove ${member.fullName}? This cannot be undone.`)) {
                onDelete(member.id);
                onClose();
              }
            }}
            leftIcon={<Trash2 className="w-3.5 h-3.5" />}
          >
            Remove
          </Button>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onClose();
                onEdit(member);
              }}
              leftIcon={<Edit2 className="w-3.5 h-3.5" />}
            >
              Edit Profile
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onClose();
                onCheckIn(member.id);
              }}
              leftIcon={<CheckCircle2 className="w-3.5 h-3.5 text-brand-600" />}
            >
              Check In
            </Button>
            <Button
              size="sm"
              onClick={() => {
                onClose();
                onRenew(member);
              }}
              leftIcon={<PlusCircle className="w-3.5 h-3.5" />}
            >
              Renew / Assign Plan
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Top Status Card */}
        <div className="p-4 rounded-xl bg-surface-bg border border-surface-border flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-brand-500/10 border border-brand-500/20 text-brand-600 flex items-center justify-center font-bold text-lg">
              {member.fullName.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-navy-900 text-base">{member.fullName}</span>
                <Badge variant={member.status}>{member.status}</Badge>
              </div>
              <p className="text-xs text-navy-500 font-mono mt-0.5">{member.memberNumber}</p>
            </div>
          </div>

          <div className="text-right">
            <p className="text-xs text-navy-500">Plan Validity</p>
            <p className="text-sm font-bold text-navy-900">
              {daysUntilExpiry !== null ? (
                daysUntilExpiry > 0 ? (
                  <span className="text-emerald-600">{daysUntilExpiry} days left</span>
                ) : (
                  <span className="text-rose-600">Expired</span>
                )
              ) : (
                'No Active Plan'
              )}
            </p>
          </div>
        </div>

        {/* Contact & Personal Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="space-y-3 p-4 rounded-xl border border-surface-border bg-white">
            <h4 className="font-bold text-navy-900 uppercase tracking-wider text-[11px] flex items-center gap-2">
              <User className="w-3.5 h-3.5 text-brand-600" />
              <span>Contact Information</span>
            </h4>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-navy-500">Phone:</span>
                <span className="font-medium text-navy-800">{formatPhone(member.phone)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-navy-500">Email:</span>
                <span className="font-medium text-navy-800">{member.email || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-navy-500">Gender / DOB:</span>
                <span className="font-medium text-navy-800 capitalize">
                  {member.gender} {member.dob ? `(${formatDate(member.dob)})` : ''}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-navy-500">Blood Group:</span>
                <span className="font-medium text-navy-800">{member.bloodGroup || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-navy-500">Address:</span>
                <span className="font-medium text-navy-800 truncate max-w-[180px]">{member.address || '—'}</span>
              </div>
            </div>
          </div>

          <div className="space-y-3 p-4 rounded-xl border border-surface-border bg-white">
            <h4 className="font-bold text-navy-900 uppercase tracking-wider text-[11px] flex items-center gap-2">
              <CreditCard className="w-3.5 h-3.5 text-brand-600" />
              <span>Current Membership</span>
            </h4>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-navy-500">Active Package:</span>
                <span className="font-bold text-navy-900">{member.activePlanName || 'None'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-navy-500">Expiry Date:</span>
                <span className="font-medium text-navy-800">{formatDate(member.planExpiryDate)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-navy-500">Joined On:</span>
                <span className="font-medium text-navy-800">{formatDate(member.joinDate)}</span>
              </div>
            </div>

            {member.emergencyContact && (
              <div className="pt-2 border-t border-surface-border">
                <h5 className="font-semibold text-navy-800 text-[11px] flex items-center gap-1.5 mb-1.5">
                  <Heart className="w-3.5 h-3.5 text-rose-500" />
                  <span>Emergency Contact</span>
                </h5>
                <p className="text-navy-700">
                  {member.emergencyContact.name} ({member.emergencyContact.relationship})
                </p>
                <p className="text-navy-500 font-mono mt-0.5">
                  {formatPhone(member.emergencyContact.phone)}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Member Notes */}
        {member.notes && (
          <div className="p-3.5 rounded-xl bg-amber-50/50 border border-amber-200/60 text-xs">
            <span className="font-semibold text-amber-900 block mb-1">Trainer / Operational Notes:</span>
            <p className="text-amber-800 leading-relaxed">{member.notes}</p>
          </div>
        )}
      </div>
    </Modal>
  );
};
