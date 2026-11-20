import React, { useState } from 'react';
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
  MessageSquare,
} from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Member } from '../../types/member';
import { formatDate, formatPhone, getDaysUntilExpiry } from '../../utils/formatters';
import { WhatsAppDraftModal } from '../../components/common/WhatsAppDraftModal';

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

  const [isWhatsAppOpen, setIsWhatsAppOpen] = useState(false);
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
              onClick={() => setIsWhatsAppOpen(true)}
              leftIcon={<MessageSquare className="w-3.5 h-3.5 text-[var(--success-main)]" />}
            >
              WhatsApp
            </Button>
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
              leftIcon={<CheckCircle2 className="w-3.5 h-3.5 text-[var(--brand-primary)]" />}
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
        <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-primary)] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-[var(--brand-subtle)] border border-[var(--brand-primary)]/40 text-[var(--brand-primary)] flex items-center justify-center font-bold text-lg shadow-[0_0_20px_var(--brand-glow)]">
              {member.fullName.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-[var(--text-primary)] text-base">{member.fullName}</span>
                <Badge variant={member.status}>{member.status}</Badge>
              </div>
              <p className="text-xs text-[var(--text-muted)] font-mono mt-0.5">{member.memberNumber}</p>
            </div>
          </div>

          <div className="text-right">
            <p className="text-xs text-[var(--text-muted)]">Plan Validity</p>
            <p className="text-sm font-bold text-[var(--text-primary)]">
              {daysUntilExpiry !== null ? (
                daysUntilExpiry > 0 ? (
                  <span className="text-[var(--success-main)]">{daysUntilExpiry} days left</span>
                ) : (
                  <span className="text-[var(--error-main)]">Expired</span>
                )
              ) : (
                'No Active Plan'
              )}
            </p>
          </div>
        </div>

        {/* Contact & Personal Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="space-y-3 p-4 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)]">
            <h4 className="font-bold text-[var(--text-primary)] uppercase tracking-wider text-[11px] flex items-center gap-2">
              <User className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
              <span>Contact Information</span>
            </h4>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-[var(--text-muted)]">Phone:</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-medium text-[var(--text-primary)]">{formatPhone(member.phone)}</span>
                  <button
                    onClick={() => setIsWhatsAppOpen(true)}
                    title="Open WhatsApp Draft"
                    className="p-1 rounded text-[var(--success-main)] hover:text-[var(--success-main)] hover:bg-[var(--success-bg)] transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Email:</span>
                <span className="font-medium text-[var(--text-primary)]">{member.email || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Gender / DOB:</span>
                <span className="font-medium text-[var(--text-primary)] capitalize">
                  {member.gender} {member.dob ? `(${formatDate(member.dob)})` : ''}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Blood Group:</span>
                <span className="font-medium text-[var(--text-primary)]">{member.bloodGroup || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Address:</span>
                <span className="font-medium text-[var(--text-primary)] truncate max-w-[180px]">{member.address || '—'}</span>
              </div>
            </div>
          </div>

          <div className="space-y-3 p-4 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)]">
            <h4 className="font-bold text-[var(--text-primary)] uppercase tracking-wider text-[11px] flex items-center gap-2">
              <CreditCard className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
              <span>Current Membership</span>
            </h4>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Active Package:</span>
                <span className="font-bold text-[var(--brand-primary)]">{member.activePlanName || 'None'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Expiry Date:</span>
                <span className="font-medium text-[var(--text-primary)]">{formatDate(member.planExpiryDate)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Joined On:</span>
                <span className="font-medium text-[var(--text-primary)]">{formatDate(member.joinDate)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Assigned Trainer:</span>
                <span className="font-semibold text-[var(--brand-primary)]">
                  {member.assignedTrainerName || 'General Gym Trainer'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Admitted By:</span>
                <span className="font-medium text-[var(--text-primary)]">
                  {member.admittedBy || 'Front Desk / Admin'}
                </span>
              </div>
            </div>

            {member.emergencyContact && (
              <div className="pt-2 border-t border-[var(--border-primary)]">
                <h5 className="font-semibold text-[var(--text-primary)] text-[11px] flex items-center gap-1.5 mb-1.5">
                  <Heart className="w-3.5 h-3.5 text-[var(--error-main)]" />
                  <span>Emergency Contact</span>
                </h5>
                <p className="text-[var(--text-primary)]">
                  {member.emergencyContact.name} ({member.emergencyContact.relationship})
                </p>
                <p className="text-[var(--text-muted)] font-mono mt-0.5">
                  {formatPhone(member.emergencyContact.phone)}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Member Notes */}
        {member.notes && (
          <div className="p-3.5 rounded-xl bg-[var(--warning-bg)] border border-[var(--warning-border)] text-xs">
            <span className="font-semibold text-[var(--warning-text)] block mb-1">Trainer / Operational Notes:</span>
            <p className="text-[var(--warning-text)] leading-relaxed">{member.notes}</p>
          </div>
        )}
      </div>

      {/* Free WhatsApp Draft Modal */}
      <WhatsAppDraftModal
        isOpen={isWhatsAppOpen}
        onClose={() => setIsWhatsAppOpen(false)}
        member={member}
        initialType="general"
      />
    </Modal>
  );
};