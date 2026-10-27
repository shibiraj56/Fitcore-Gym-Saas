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
              leftIcon={<MessageSquare className="w-3.5 h-3.5 text-emerald-400" />}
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
              leftIcon={<CheckCircle2 className="w-3.5 h-3.5 text-brand-400" />}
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
        <div className="p-4 rounded-xl bg-[#17151F] border border-[#302B3C] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-brand-500/20 border border-brand-500/40 text-brand-300 flex items-center justify-center font-bold text-lg shadow-violet-subtle">
              {member.fullName.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-white text-base">{member.fullName}</span>
                <Badge variant={member.status}>{member.status}</Badge>
              </div>
              <p className="text-xs text-navy-400 font-mono mt-0.5">{member.memberNumber}</p>
            </div>
          </div>

          <div className="text-right">
            <p className="text-xs text-navy-400">Plan Validity</p>
            <p className="text-sm font-bold text-white">
              {daysUntilExpiry !== null ? (
                daysUntilExpiry > 0 ? (
                  <span className="text-emerald-400">{daysUntilExpiry} days left</span>
                ) : (
                  <span className="text-rose-400">Expired</span>
                )
              ) : (
                'No Active Plan'
              )}
            </p>
          </div>
        </div>

        {/* Contact & Personal Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="space-y-3 p-4 rounded-xl border border-[#302B3C] bg-[#17151F]">
            <h4 className="font-bold text-white uppercase tracking-wider text-[11px] flex items-center gap-2">
              <User className="w-3.5 h-3.5 text-brand-400" />
              <span>Contact Information</span>
            </h4>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-navy-400">Phone:</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-medium text-navy-100">{formatPhone(member.phone)}</span>
                  <button
                    onClick={() => setIsWhatsAppOpen(true)}
                    title="Open WhatsApp Draft"
                    className="p-1 rounded text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex justify-between">
                <span className="text-navy-400">Email:</span>
                <span className="font-medium text-navy-100">{member.email || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-navy-400">Gender / DOB:</span>
                <span className="font-medium text-navy-100 capitalize">
                  {member.gender} {member.dob ? `(${formatDate(member.dob)})` : ''}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-navy-400">Blood Group:</span>
                <span className="font-medium text-navy-100">{member.bloodGroup || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-navy-400">Address:</span>
                <span className="font-medium text-navy-100 truncate max-w-[180px]">{member.address || '—'}</span>
              </div>
            </div>
          </div>

          <div className="space-y-3 p-4 rounded-xl border border-[#302B3C] bg-[#17151F]">
            <h4 className="font-bold text-white uppercase tracking-wider text-[11px] flex items-center gap-2">
              <CreditCard className="w-3.5 h-3.5 text-brand-400" />
              <span>Current Membership</span>
            </h4>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-navy-400">Active Package:</span>
                <span className="font-bold text-brand-300">{member.activePlanName || 'None'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-navy-400">Expiry Date:</span>
                <span className="font-medium text-navy-100">{formatDate(member.planExpiryDate)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-navy-400">Joined On:</span>
                <span className="font-medium text-navy-100">{formatDate(member.joinDate)}</span>
              </div>
            </div>

            {member.emergencyContact && (
              <div className="pt-2 border-t border-[#302B3C]">
                <h5 className="font-semibold text-navy-200 text-[11px] flex items-center gap-1.5 mb-1.5">
                  <Heart className="w-3.5 h-3.5 text-rose-400" />
                  <span>Emergency Contact</span>
                </h5>
                <p className="text-navy-100">
                  {member.emergencyContact.name} ({member.emergencyContact.relationship})
                </p>
                <p className="text-navy-400 font-mono mt-0.5">
                  {formatPhone(member.emergencyContact.phone)}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Member Notes */}
        {member.notes && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs">
            <span className="font-semibold text-amber-300 block mb-1">Trainer / Operational Notes:</span>
            <p className="text-amber-200 leading-relaxed">{member.notes}</p>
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
