import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Save,
  ShieldCheck,
  Dumbbell,
  Receipt,
  FileText,
  Upload,
  Trash2,
  Image as ImageIcon,
  CheckCircle,
  Eye,
  MessageSquare,
  Send,
  Clock,
  CheckCircle2,
  AlertCircle,
  Sliders,
  DollarSign,
  UserCheck,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { demoStore } from '../../data/demoStore';
import { db, isFirebaseConfigured } from '../../config/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { sanitizeFirestoreData } from '../../utils/firestoreSanitizer';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../context/ToastContext';
import { GymStackIcon } from '../../components/common/GymStackLogo';
import { notificationService } from '../../services/notificationService';
import { WhatsAppNotificationConfig } from '../../types/notification';
import {
  DEFAULT_WHATSAPP_CONFIG,
  formatWelcomeMessage,
  formatInvoiceReceiptMessage,
  formatRenewalMessage,
  formatPaymentMessage,
} from '../../../server/whatsapp/reminderEngine';

export const GymSettings: React.FC = () => {
  const { currentGym, userProfile, reloadProfile, isDemoMode } = useAuth();
  const { success, error, info } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isTrainer = userProfile?.role === 'trainer';

  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pincode, setPincode] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [taxNumber, setTaxNumber] = useState('');
  const [receiptPrefix, setReceiptPrefix] = useState('');
  const [memberPrefix, setMemberPrefix] = useState('');
  const [loading, setLoading] = useState(false);

  // WhatsApp Configuration State
  const navigate = useNavigate();
  const [waConfig, setWaConfig] = useState<WhatsAppNotificationConfig>({
    ...DEFAULT_WHATSAPP_CONFIG,
    gymId: currentGym?.id || userProfile?.gymId || '',
  });
  const [testPhoneNumber, setTestPhoneNumber] = useState('');
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [previewType, setPreviewType] = useState<'welcome' | 'invoice' | 'renewal' | 'payment'>('welcome');
  const [notifSummary, setNotifSummary] = useState({ total: 0, delivered: 0, failed: 0, skipped: 0 });

  useEffect(() => {
    if (currentGym) {
      setName(currentGym.name || '');
      setTagline(currentGym.tagline || '');
      setLogoUrl(currentGym.logoUrl || '');
      setAddress(currentGym.address || '');
      setCity(currentGym.city || '');
      setState(currentGym.state || '');
      setPincode(currentGym.pincode || '');
      setPhone(currentGym.phone || '');
      setEmail(currentGym.email || '');
      setTaxNumber(currentGym.taxNumber || '');
      setReceiptPrefix(currentGym.receiptPrefix || 'REC');
      setMemberPrefix(currentGym.memberPrefix || 'MEM');

      notificationService.getConfig(currentGym.id).then((cfg) => {
        setWaConfig(cfg);
        setTestPhoneNumber(cfg.testPhoneNumber || currentGym.phone || '');
      });

      notificationService.getNotifications(currentGym.id).then((notifs) => {
        setNotifSummary({
          total: notifs.length,
          delivered: notifs.filter((n) => n.status === 'delivered').length,
          failed: notifs.filter((n) => n.status === 'failed').length,
          skipped: notifs.filter((n) => n.status === 'skipped').length,
        });
      });
    }
  }, [currentGym]);

  const handleSendTestWhatsApp = async () => {
    if (!currentGym) return;
    if (!testPhoneNumber.trim()) {
      error('Phone Required', 'Please enter a test phone number to receive the verification alert.');
      return;
    }

    setIsSendingTest(true);
    try {
      const res = await notificationService.sendSingleReminder({
        gymId: currentGym.id,
        type: 'test_message',
        testPhoneNumber: testPhoneNumber.trim(),
      });

      if (res.success) {
        success('Test Dispatched', `WhatsApp verification alert sent to ${testPhoneNumber.trim()}.`);
        const updated = await notificationService.getConfig(currentGym.id);
        setWaConfig(updated);
      } else {
        error('Test Failed', res.error || 'Failed to dispatch test WhatsApp alert.');
      }
    } catch (err: any) {
      error('Error', err.message || 'Could not send test message.');
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      error('Invalid File Type', 'Please upload an image file (PNG, JPG, SVG, WebP).');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      error('File Too Large', 'Maximum file size allowed is 2 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setLogoUrl(result);
      success('Logo Loaded', 'New logo preview updated. Click "Save Gym Settings" to apply changes.');
    };
    reader.onerror = () => {
      error('File Error', 'Failed to read image file.');
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    setLogoUrl('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    info('Logo Removed', 'Gym logo reset to default brand placeholder. Save changes to apply.');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentGym) return;
    if (isTrainer) {
      error('403 Forbidden', 'Trainers are not authorized to update facility settings.');
      return;
    }

    setLoading(true);
    try {
      const payload: Record<string, any> = {
        name: (name || '').trim(),
        tagline: (tagline || '').trim(),
        logoUrl: (logoUrl || '').trim(),
        address: (address || '').trim(),
        city: (city || '').trim(),
        state: (state || '').trim(),
        pincode: (pincode || '').trim(),
        phone: (phone || '').trim(),
        email: (email || '').trim(),
        taxNumber: (taxNumber || '').trim(),
        receiptPrefix: (receiptPrefix || 'REC').trim(),
        memberPrefix: (memberPrefix || 'MEM').trim(),
      };

      // 1. Update in local demoStore and localStorage for immediate persistence
      try {
        demoStore.updateGym(currentGym.id, payload);
      } catch (demoErr) {
        console.warn('[GymSettings] demoStore.updateGym warning:', demoErr);
      }
      try {
        const storedGymKey = `gymstack_gym_${currentGym.id}`;
        localStorage.setItem(storedGymKey, JSON.stringify(payload));
      } catch {}

      // 2. Persist to Firestore if live connection
      if (isFirebaseConfigured && db) {
        try {
          const gymRef = doc(db, 'gyms', currentGym.id);
          const sanitized = sanitizeFirestoreData({
            ...payload,
            updatedAt: new Date().toISOString(),
          });
          await setDoc(gymRef, sanitized, { merge: true });
        } catch (firestoreErr) {
          console.warn('[GymSettings] Firestore setDoc failed, kept in local storage:', firestoreErr);
        }
      }

      if (waConfig) {
        try {
          await notificationService.saveConfig(currentGym.id, {
            ...waConfig,
            testPhoneNumber: testPhoneNumber.trim(),
          });
        } catch {}
      }

      await reloadProfile();
      success('Settings Saved', `${name || 'Facility'} business profile, white-label branding, and WhatsApp alerts updated.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update gym settings.';
      error('Error', msg);
    } finally {
      setLoading(false);
    }
  };

  if (isTrainer) {
    return (
      <div className="p-8 text-center bg-white rounded-2xl border border-[#E8EAF1] shadow-sm max-w-lg mx-auto my-12">
        <div className="w-12 h-12 bg-[#FEF2F2] text-[#DC2626] rounded-xl flex items-center justify-center mx-auto mb-4 font-bold text-lg border border-[#FECACA]">
          403
        </div>
        <h2 className="text-lg font-bold text-[#171827] mb-1">Access Restricted</h2>
        <p className="text-xs text-[#667085] mb-4">
          Trainers are not authorized to view or configure facility subscription settings or branding.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold text-[#171827] tracking-tight">Facility Settings & Branding</h2>
        <p className="text-xs text-[#667085] mt-0.5">
          Configure business identity, white-label gym logos, GSTIN, and tenant receipt metadata
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* White-Label Gym Logo & Branding */}
        <Card
          title="White-Label Gym Branding"
          subtitle="Upload your custom gym logo. Appears on dashboard, sidebar, top navigation, member invoices & receipts"
        >
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-6">
              {/* Logo Preview Tile: Light & Dark rendering */}
              <div className="flex items-center gap-3">
                <div className="flex flex-col items-center">
                  <span className="text-[10px] font-semibold text-navy-500 uppercase tracking-wider mb-1.5">
                    Light (Invoices)
                  </span>
                  <div className="w-20 h-20 rounded-2xl bg-white border border-surface-border shadow-subtle p-2 flex items-center justify-center overflow-hidden">
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt={`${name || 'Gym'} Logo`}
                        className="max-w-full max-h-full object-contain"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-navy-400">
                        <GymStackIcon size="sm" variant="gradient" />
                        <span className="text-[9px] font-bold text-navy-500 mt-1 uppercase">
                          {currentGym?.code || 'GYM'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-center">
                  <span className="text-[10px] font-semibold text-navy-500 uppercase tracking-wider mb-1.5">
                    Dark (Sidebar)
                  </span>
                  <div className="w-20 h-20 rounded-2xl bg-navy-900 border border-navy-800 shadow-subtle p-2 flex items-center justify-center overflow-hidden">
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt={`${name || 'Gym'} Logo`}
                        className="max-w-full max-h-full object-contain"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-brand-400">
                        <GymStackIcon size="sm" variant="gradient" />
                        <span className="text-[9px] font-bold text-navy-300 mt-1 uppercase">
                          {currentGym?.code || 'GYM'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Actions & Guidelines */}
              <div className="flex-1 space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png, image/jpeg, image/svg+xml, image/webp"
                    className="hidden"
                    onChange={handleFileUpload}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    leftIcon={<Upload className="w-4 h-4 text-brand-600" />}
                  >
                    {logoUrl ? 'Replace Logo Image' : 'Upload Logo Image'}
                  </Button>

                  {logoUrl && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleRemoveLogo}
                      className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                      leftIcon={<Trash2 className="w-4 h-4 text-rose-500" />}
                    >
                      Remove Logo
                    </Button>
                  )}
                </div>

                <div className="text-[11px] text-navy-500 space-y-1">
                  <p>• Recommended format: High-resolution PNG, SVG, or WebP with transparent background.</p>
                  <p>• Max file size: 2 MB. Square or horizontal aspect ratios render best.</p>
                </div>
              </div>
            </div>

            {/* Optional Direct URL Input */}
            <div>
              <Input
                label="Direct Logo URL (Alternative)"
                type="text"
                value={logoUrl.startsWith('data:') ? '' : logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://example.com/assets/gym-logo.png"
                helperText="Enter a publicly accessible image URL or use the upload button above"
                leftIcon={<ImageIcon className="w-4 h-4 text-navy-400" />}
              />
            </div>
          </div>
        </Card>

        {/* Basic Info */}
        <Card title="Business Identity" subtitle="Visible on customer invoices, receipts & badges">
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Gym Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Input
                label="Brand Tagline"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Strength & Conditioning"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Official Contact Phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
              <Input
                label="Official Contact Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <Input
              label="Street Address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label="City"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                required
              />
              <Input
                label="State"
                value={state}
                onChange={(e) => setState(e.target.value)}
                required
              />
              <Input
                label="PIN Code"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                required
              />
            </div>
          </div>
        </Card>

        {/* Invoicing & Prefixes */}
        <Card title="Taxation & Invoicing Rules" subtitle="Formatting applied to generated receipts">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="GSTIN Number (Optional)"
              value={taxNumber}
              onChange={(e) => setTaxNumber(e.target.value)}
              placeholder="36AABCU9603R1ZM"
            />
            <Input
              label="Receipt Prefix"
              value={receiptPrefix}
              onChange={(e) => setReceiptPrefix(e.target.value)}
              helperText="e.g. REC-YF"
              required
            />
            <Input
              label="Member ID Format / Prefix"
              value={memberPrefix}
              onChange={(e) => setMemberPrefix(e.target.value)}
              helperText="Custom prefix or format pattern (e.g. YF, HF_, MEM/2026/, PC)"
              placeholder="e.g. YF, HF_, PC"
            />
          </div>
        </Card>

        {/* WhatsApp Notifications & Automated Alerts */}
        <Card
          title="WhatsApp Notifications & Automated Reminders"
          subtitle="Configure membership renewal reminders, pending balance alerts, Meta Business API sender, and quiet hours"
        >
          <div className="space-y-6">
            {/* Status & Provider Banner */}
            <div className="p-4 rounded-xl bg-surface-bg border border-surface-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand-500/10 border border-brand-500/30 flex items-center justify-center text-brand-600 flex-shrink-0">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-navy-900 text-sm">Automated Alerts Engine</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        waConfig.isEnabled ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {waConfig.isEnabled ? 'Automations Active' : 'Test Sandbox Mode'}
                    </span>
                  </div>
                  <p className="text-xs text-navy-500 mt-0.5">
                    Provider: <strong className="text-navy-700 capitalize">{waConfig.provider.replace(/_/g, ' ')}</strong> • Timezone: {waConfig.timezone}
                  </p>
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={waConfig.isEnabled}
                  onChange={(e) => setWaConfig({ ...waConfig, isEnabled: e.target.checked })}
                  className="rounded border-surface-border text-brand-500 focus:ring-brand-500/30 h-4 w-4"
                />
                <span className="text-xs font-bold text-navy-800">Enable Automated Sending</span>
              </label>
            </div>

            {/* Delivery KPI Summary & Link to Dashboard */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-surface-bg border border-surface-border">
                <span className="text-[10px] font-semibold text-navy-500 uppercase tracking-wider">Total Dispatched</span>
                <p className="text-xl font-black text-navy-900 mt-1">{notifSummary.total}</p>
              </div>
              <div className="p-3 rounded-xl bg-surface-bg border border-surface-border">
                <span className="text-[10px] font-semibold text-emerald-600 uppercase tracking-wider">Delivered</span>
                <p className="text-xl font-black text-emerald-600 mt-1">{notifSummary.delivered}</p>
              </div>
              <div className="p-3 rounded-xl bg-surface-bg border border-surface-border">
                <span className="text-[10px] font-semibold text-rose-600 uppercase tracking-wider">Failed / Ineligible</span>
                <p className="text-xl font-black text-rose-600 mt-1">{notifSummary.failed}</p>
              </div>
              <div className="p-3 rounded-xl bg-surface-bg border border-surface-border flex flex-col justify-between">
                <span className="text-[10px] font-semibold text-navy-500 uppercase tracking-wider">Audit & Retries</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => navigate('/notifications')}
                  rightIcon={<Send className="w-3 h-3" />}
                  className="mt-1 h-7 text-[11px] px-2"
                >
                  View Alerts Log
                </Button>
              </div>
            </div>

            {/* Reminder Schedule & Workflow Cadence — 4 Modular Automation Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* 1. Welcome & Plan Confirmation */}
              <div className="p-4 rounded-xl border border-[#E8EAF1] space-y-3 bg-[#F8F9FC] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-[#7C3AED]" />
                      <span className="text-xs font-bold text-[#171827]">Welcome & Plan Confirmation</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={waConfig.welcomeMessageEnabled}
                      onChange={(e) =>
                        setWaConfig({ ...waConfig, welcomeMessageEnabled: e.target.checked })
                      }
                      className="rounded border-[#E8EAF1] bg-white text-[#7C3AED] h-4 w-4"
                    />
                  </div>
                  <p className="text-[11px] text-[#667085] leading-relaxed mt-2">
                    Dispatches instant welcome confirmation when a new member is registered and assigned a membership package.
                  </p>
                </div>
                <div className="pt-2 border-t border-[#E8EAF1] flex items-center justify-between">
                  <span className="text-[10px] text-[#667085] font-mono">Template: {waConfig.welcomeTemplateName || 'welcome_member'}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setPreviewType('welcome');
                      setPreviewModalOpen(true);
                    }}
                    leftIcon={<Eye className="w-3 h-3 text-[#7C3AED]" />}
                    className="h-6 text-[10px] px-2 text-[#7C3AED] hover:text-[#6D28D9]"
                  >
                    Preview
                  </Button>
                </div>
              </div>

              {/* 2. Verified Payment / Invoice Receipts */}
              <div className="p-4 rounded-xl border border-[#E8EAF1] space-y-3 bg-[#F8F9FC] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-[#059669]" />
                      <span className="text-xs font-bold text-[#171827]">Invoice & Payment Receipts</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={waConfig.invoiceReceiptEnabled}
                      onChange={(e) =>
                        setWaConfig({ ...waConfig, invoiceReceiptEnabled: e.target.checked })
                      }
                      className="rounded border-[#E8EAF1] bg-white text-[#7C3AED] h-4 w-4"
                    />
                  </div>
                  <p className="text-[11px] text-[#667085] leading-relaxed mt-2">
                    Messages official payment receipts with receipt #, amount, mode, and online link after verified invoice recording.
                  </p>
                </div>
                <div className="pt-2 border-t border-[#E8EAF1] flex items-center justify-between">
                  <span className="text-[10px] text-[#667085] font-mono">Template: {waConfig.invoiceTemplateName || 'invoice_receipt'}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setPreviewType('invoice');
                      setPreviewModalOpen(true);
                    }}
                    leftIcon={<Eye className="w-3 h-3 text-[#059669]" />}
                    className="h-6 text-[10px] px-2 text-[#059669] hover:text-[#047857]"
                  >
                    Preview
                  </Button>
                </div>
              </div>

              {/* 3. Renewal Alerts */}
              <div className="p-4 rounded-xl border border-[#E8EAF1] space-y-3 bg-[#F8F9FC] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#7C3AED]" />
                      <span className="text-xs font-bold text-[#171827]">Membership Renewal Alerts</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={waConfig.renewalRemindersEnabled}
                      onChange={(e) =>
                        setWaConfig({ ...waConfig, renewalRemindersEnabled: e.target.checked })
                      }
                      className="rounded border-[#E8EAF1] bg-white text-[#7C3AED] h-4 w-4"
                    />
                  </div>
                  <p className="text-[11px] text-[#667085] leading-relaxed mt-2">
                    Alerts at <strong>7 days</strong>, <strong>3 days</strong>, <strong>1 day</strong> before expiry, on expiry date, and overdue follow-up.
                  </p>
                  <div className="pt-2 border-t border-[#E8EAF1] text-[11px] text-[#475467] space-y-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={waConfig.schedule.onExpiry}
                        onChange={(e) =>
                          setWaConfig({
                            ...waConfig,
                            schedule: { ...waConfig.schedule, onExpiry: e.target.checked },
                          })
                        }
                        className="rounded border-[#E8EAF1] bg-white text-[#7C3AED]"
                      />
                      <span>Alert on exact expiry date (0 days)</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={waConfig.schedule.overdueDays.includes(3)}
                        onChange={(e) => {
                          const newOverdue = e.target.checked
                            ? [...waConfig.schedule.overdueDays, 3]
                            : waConfig.schedule.overdueDays.filter((d) => d !== 3);
                          setWaConfig({
                            ...waConfig,
                            schedule: { ...waConfig.schedule, overdueDays: newOverdue },
                          });
                        }}
                        className="rounded border-[#E8EAF1] bg-white text-[#7C3AED]"
                      />
                      <span>Follow-up 3 days after expiry</span>
                    </label>
                  </div>
                </div>
                <div className="pt-2 border-t border-[#E8EAF1] flex items-center justify-between">
                  <span className="text-[10px] text-[#667085] font-mono">Template: {waConfig.renewalTemplateName || 'membership_expiry_reminder'}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setPreviewType('renewal');
                      setPreviewModalOpen(true);
                    }}
                    leftIcon={<Eye className="w-3 h-3 text-[#7C3AED]" />}
                    className="h-6 text-[10px] px-2 text-[#7C3AED] hover:text-[#6D28D9]"
                  >
                    Preview
                  </Button>
                </div>
              </div>

              {/* 4. Payment Alerts */}
              <div className="p-4 rounded-xl border border-[#E8EAF1] space-y-3 bg-[#F8F9FC] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <DollarSign className="w-4 h-4 text-[#059669]" />
                      <span className="text-xs font-bold text-[#171827]">Pending Balance Reminders</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={waConfig.paymentRemindersEnabled}
                      onChange={(e) =>
                        setWaConfig({ ...waConfig, paymentRemindersEnabled: e.target.checked })
                      }
                      className="rounded border-[#E8EAF1] bg-white text-[#7C3AED] h-4 w-4"
                    />
                  </div>
                  <p className="text-[11px] text-[#667085] leading-relaxed mt-2">
                    Reminds members with verified pending balances before and on due date. Excludes fully settled passes.
                  </p>
                  <div className="pt-2 border-t border-surface-border text-[11px] text-navy-300 space-y-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={waConfig.schedule.onPaymentDue}
                        onChange={(e) =>
                          setWaConfig({
                            ...waConfig,
                            schedule: { ...waConfig.schedule, onPaymentDue: e.target.checked },
                          })
                        }
                        className="rounded border-surface-border bg-surface-bg text-brand-500"
                      />
                      <span>Alert on payment due date</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={waConfig.schedule.paymentOverdueDays.includes(3)}
                        onChange={(e) => {
                          const newOverdue = e.target.checked
                            ? [...waConfig.schedule.paymentOverdueDays, 3]
                            : waConfig.schedule.paymentOverdueDays.filter((d) => d !== 3);
                          setWaConfig({
                            ...waConfig,
                            schedule: { ...waConfig.schedule, paymentOverdueDays: newOverdue },
                          });
                        }}
                        className="rounded border-surface-border bg-surface-bg text-brand-500"
                      />
                      <span>Follow-up 3 days after due date</span>
                    </label>
                  </div>
                </div>
                <div className="pt-2 border-t border-surface-border flex items-center justify-between">
                  <span className="text-[10px] text-navy-400 font-mono">Template: {waConfig.paymentTemplateName || 'payment_due_reminder'}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setPreviewType('payment');
                      setPreviewModalOpen(true);
                    }}
                    leftIcon={<Eye className="w-3 h-3 text-emerald-400" />}
                    className="h-6 text-[10px] px-2 text-emerald-400 hover:text-emerald-300"
                  >
                    Preview
                  </Button>
                </div>
              </div>
            </div>

            {/* Provider & Meta Business Sender */}
            <div className="p-4 rounded-xl bg-surface-bg border border-surface-border space-y-4">
              <h4 className="text-xs font-bold text-navy-900 uppercase tracking-wide">
                Meta WhatsApp Business API Settings
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-navy-200 mb-1.5">
                    Integration Provider Mode
                  </label>
                  <select
                    value={waConfig.provider}
                    onChange={(e) =>
                      setWaConfig({
                        ...waConfig,
                        provider: e.target.value as 'meta_cloud_api' | 'mock_test_mode',
                      })
                    }
                    className="w-full rounded-lg border border-surface-border bg-surface-elevated px-3.5 py-2 text-sm text-navy-50 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  >
                    <option value="mock_test_mode">Sandbox / Mock Provider (Safe Test Mode)</option>
                    <option value="meta_cloud_api">Official Meta Cloud API (Production)</option>
                  </select>
                </div>

                <Input
                  label="Sender WhatsApp Phone Number ID"
                  value={waConfig.senderPhoneNumberId || ''}
                  onChange={(e) => setWaConfig({ ...waConfig, senderPhoneNumberId: e.target.value })}
                  placeholder="e.g. 109876543210987"
                  helperText="Found in Meta Developer App > WhatsApp > API Setup"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Meta Business Account ID (WABA)"
                  value={waConfig.businessAccountId || ''}
                  onChange={(e) => setWaConfig({ ...waConfig, businessAccountId: e.target.value })}
                  placeholder="e.g. 102938475610293"
                />

                <Input
                  label="Sender Display Phone Number"
                  value={waConfig.senderDisplayPhone || ''}
                  onChange={(e) => setWaConfig({ ...waConfig, senderDisplayPhone: e.target.value })}
                  placeholder="+91 98765 43210"
                  helperText="Verified phone number displayed to gym members"
                />
              </div>

              {/* Approved Meta WhatsApp Templates */}
              <div className="pt-2 border-t border-surface-border">
                <h5 className="text-[11px] font-bold text-navy-800 uppercase tracking-wider mb-2">
                  Approved Meta Message Template Names
                </h5>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Welcome Template Name"
                    value={waConfig.welcomeTemplateName || 'welcome_member'}
                    onChange={(e) => setWaConfig({ ...waConfig, welcomeTemplateName: e.target.value })}
                    helperText="Template category: UTILITY"
                  />
                  <Input
                    label="Invoice / Receipt Template Name"
                    value={waConfig.invoiceTemplateName || 'invoice_receipt'}
                    onChange={(e) => setWaConfig({ ...waConfig, invoiceTemplateName: e.target.value })}
                    helperText="Template category: UTILITY"
                  />
                  <Input
                    label="Renewal Reminder Template Name"
                    value={waConfig.renewalTemplateName || 'membership_expiry_reminder'}
                    onChange={(e) => setWaConfig({ ...waConfig, renewalTemplateName: e.target.value })}
                    helperText="Template category: UTILITY"
                  />
                  <Input
                    label="Payment Due Template Name"
                    value={waConfig.paymentTemplateName || 'payment_due_reminder'}
                    onChange={(e) => setWaConfig({ ...waConfig, paymentTemplateName: e.target.value })}
                    helperText="Template category: UTILITY"
                  />
                </div>
              </div>
            </div>

            {/* Quiet Hours & Timezone */}
            <div className="p-4 rounded-xl bg-surface-bg border border-surface-border space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-navy-900 uppercase tracking-wide">
                    Quiet Hours Protection
                  </h4>
                  <p className="text-[11px] text-navy-500 mt-0.5">
                    Prevents automated alerts during late evening and early morning hours
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={waConfig.quietHours.enabled}
                  onChange={(e) =>
                    setWaConfig({
                      ...waConfig,
                      quietHours: { ...waConfig.quietHours, enabled: e.target.checked },
                    })
                  }
                  className="rounded border-surface-border text-brand-500 h-4 w-4"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="Quiet Hours Start"
                  type="time"
                  value={waConfig.quietHours.start}
                  onChange={(e) =>
                    setWaConfig({
                      ...waConfig,
                      quietHours: { ...waConfig.quietHours, start: e.target.value },
                    })
                  }
                  helperText="Default: 21:00 (9:00 PM)"
                />

                <Input
                  label="Quiet Hours End"
                  type="time"
                  value={waConfig.quietHours.end}
                  onChange={(e) =>
                    setWaConfig({
                      ...waConfig,
                      quietHours: { ...waConfig.quietHours, end: e.target.value },
                    })
                  }
                  helperText="Default: 08:00 (8:00 AM)"
                />

                <div>
                  <label className="block text-xs font-semibold text-navy-200 mb-1.5">
                    Gym Facility Timezone
                  </label>
                  <select
                    value={waConfig.timezone}
                    onChange={(e) => setWaConfig({ ...waConfig, timezone: e.target.value })}
                    className="w-full rounded-lg border border-surface-border bg-surface-elevated px-3.5 py-2 text-sm text-navy-50 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  >
                    <option value="Asia/Kolkata">Asia/Kolkata (IST - UTC+05:30)</option>
                    <option value="UTC">UTC (Universal Coordinated Time)</option>
                    <option value="Asia/Dubai">Asia/Dubai (GST - UTC+04:00)</option>
                    <option value="America/New_York">America/New_York (EST/EDT)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Verification Test Message Section */}
            <div className="p-4 rounded-xl bg-white border border-[#E8EAF1] space-y-4 shadow-xs">
              <h4 className="text-xs font-bold text-[#171827] uppercase tracking-wide">
                Integration Test & Verification
              </h4>
              <p className="text-[11px] text-[#667085]">
                Dispatch an authorized test message to verify your phone number and template rendering before enabling member automations.
              </p>

              <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                <div className="flex-1">
                  <Input
                    label="Authorized Test Phone Number"
                    value={testPhoneNumber}
                    onChange={(e) => setTestPhoneNumber(e.target.value)}
                    placeholder="+91 98765 43210"
                    helperText="Include country code without special characters (e.g. +91 98765 43210)"
                  />
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleSendTestWhatsApp}
                  isLoading={isSendingTest}
                  leftIcon={<Send className="w-4 h-4 text-[#7C3AED]" />}
                  className="mb-1"
                >
                  Send Verification Test
                </Button>
              </div>

              {/* Status and Last Sent */}
              <div className="text-[11px] text-[#667085] pt-2 border-t border-[#E8EAF1] flex flex-wrap items-center justify-between gap-2">
                <span>
                  Last Test Sent: <strong>{waConfig.lastTestMessageAt ? new Date(waConfig.lastTestMessageAt).toLocaleString('en-IN') : 'None yet'}</strong>
                </span>
                <span className="text-[#667085]">
                  API Token Status: <strong className="text-[#027A48]">Encrypted on Server</strong>
                </span>
              </div>
            </div>
          </div>
        </Card>

        {/* Member Consent & Opt-Out Policy */}
        <div className="p-4 rounded-xl bg-surface-card border border-surface-border space-y-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-brand-600" />
            <h4 className="text-xs font-bold text-navy-900 uppercase tracking-wide">
              Member Consent & WhatsApp Opt-Out Compliance
            </h4>
          </div>
          <p className="text-xs text-navy-600 leading-relaxed">
            GymStack complies with official WhatsApp Business Platform messaging policies and India TRAI/DLT regulations.
            All communications are categorized under utility and account updates. Gym staff can manage member communication consent
            directly in the <strong className="text-navy-800">Members Directory</strong> or the <strong className="text-navy-800">WhatsApp Alerts</strong> dashboard.
            When a member opts out, the automated reminders engine immediately halts all scheduled dispatches.
          </p>
        </div>

        {/* Multi-Tenant Security Info */}
        <div className="p-4 rounded-xl bg-brand-500/10 border border-brand-500/30 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-brand-400 flex-shrink-0 mt-0.5" />
          <div className="text-xs">
            <p className="font-semibold text-brand-300">Tenant Isolation Policy</p>
            <p className="text-navy-300 mt-0.5 leading-relaxed">
              This gym's records are partitioned under unique identifier{' '}
              <code className="font-mono bg-surface-elevated px-1.5 py-0.5 rounded border border-brand-500/40 text-brand-300 font-bold">
                {currentGym?.id}
              </code>
              . Members, check-ins, staff, and financial records are strictly prohibited from leaking to other gyms.
            </p>
          </div>
        </div>

        <div className="flex justify-end">
          <Button type="submit" isLoading={loading} leftIcon={<Save className="w-4 h-4" />}>
            Save Gym Settings
          </Button>
        </div>
      </form>

      {/* Template Preview Simulator Modal */}
      <Modal
        isOpen={previewModalOpen}
        onClose={() => setPreviewModalOpen(false)}
        title="WhatsApp Message Template Preview"
        description="Simulated preview with gym profile variables and sample member data"
        size="md"
        footer={
          <Button variant="outline" size="sm" onClick={() => setPreviewModalOpen(false)}>
            Close Preview
          </Button>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2 p-1.5 rounded-lg bg-[#F8F9FC] border border-[#E8EAF1] text-xs">
            {(['welcome', 'invoice', 'renewal', 'payment'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setPreviewType(t)}
                className={`flex-1 py-1 px-2 rounded-md font-semibold capitalize transition-all cursor-pointer ${
                  previewType === t
                    ? 'bg-[#7C3AED] text-white shadow-xs'
                    : 'text-[#667085] hover:text-[#171827]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div>
            <span className="text-[#667085] text-[10px] uppercase font-bold block mb-1.5">
              Simulated WhatsApp Screen
            </span>
            <div className="p-4 rounded-2xl bg-[#EFEAE2] border border-[#E8EAF1] text-xs text-[#171827] font-sans shadow-inner">
              <div className="bg-white p-3.5 rounded-xl rounded-tl-none shadow-sm space-y-2 whitespace-pre-wrap leading-relaxed max-w-sm border border-[#E0D8CE]">
                <p>
                  {previewType === 'welcome'
                    ? formatWelcomeMessage({
                        memberName: 'Rahul Sharma',
                        memberNumber: `${memberPrefix || currentGym?.code || 'YF'}-1001`,
                        gymName: name || currentGym?.name || 'GymStack Facility',
                        gymPhone: phone || currentGym?.phone || '+91 98765 43210',
                        planName: 'Annual Diamond Pass',
                        startDate: new Date().toISOString().split('T')[0],
                        expiryDate: new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0],
                      })
                    : previewType === 'invoice'
                    ? formatInvoiceReceiptMessage({
                        memberName: 'Rahul Sharma',
                        memberNumber: `${memberPrefix || currentGym?.code || 'YF'}-1001`,
                        gymName: name || currentGym?.name || 'GymStack Facility',
                        gymPhone: phone || currentGym?.phone || '+91 98765 43210',
                        receiptNumber: `${receiptPrefix || 'REC'}-001`,
                        planName: 'Annual Diamond Pass',
                        paidAmount: 24000,
                        pendingAmount: 0,
                        totalAmount: 24000,
                        date: new Date().toISOString().split('T')[0],
                        paymentMethod: 'UPI',
                        receiptUrl: 'https://gymstack.srcodelab.space/payments',
                      })
                    : previewType === 'renewal'
                    ? formatRenewalMessage({
                        memberName: 'Rahul Sharma',
                        gymName: name || currentGym?.name || 'GymStack Facility',
                        gymPhone: phone || currentGym?.phone || '+91 98765 43210',
                        planName: 'Quarterly Fitness Pass',
                        expiryDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
                      })
                    : formatPaymentMessage({
                        memberName: 'Rahul Sharma',
                        gymName: name || currentGym?.name || 'GymStack Facility',
                        totalAmount: 13500,
                        paidAmount: 7500,
                        pendingAmount: 6000,
                        dueDate: new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0],
                      })}
                </p>
                <div className="text-[10px] text-right text-gray-400 flex items-center justify-end gap-1">
                  <span>{new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
                  <CheckCircle2 className="w-3 h-3 text-brand-500" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
};
