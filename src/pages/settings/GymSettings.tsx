import React, { useState, useEffect } from 'react';
import { Building2, Save, ShieldCheck, Dumbbell, Receipt, FileText } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { demoStore } from '../../data/demoStore';
import { db, isFirebaseConfigured } from '../../config/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { useToast } from '../../context/ToastContext';

export const GymSettings: React.FC = () => {
  const { currentGym, reloadProfile, isDemoMode } = useAuth();
  const { success, error } = useToast();

  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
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

  useEffect(() => {
    if (currentGym) {
      setName(currentGym.name);
      setTagline(currentGym.tagline || '');
      setAddress(currentGym.address);
      setCity(currentGym.city);
      setState(currentGym.state);
      setPincode(currentGym.pincode);
      setPhone(currentGym.phone);
      setEmail(currentGym.email);
      setTaxNumber(currentGym.taxNumber || '');
      setReceiptPrefix(currentGym.receiptPrefix || 'REC');
      setMemberPrefix(currentGym.memberPrefix || 'MEM');
    }
  }, [currentGym]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentGym) return;

    setLoading(true);
    try {
      const payload = {
        name,
        tagline,
        address,
        city,
        state,
        pincode,
        phone,
        email,
        taxNumber,
        receiptPrefix,
        memberPrefix,
      };

      if (!isDemoMode && isFirebaseConfigured && db) {
        const gymRef = doc(db, 'gyms', currentGym.id);
        await updateDoc(gymRef, { ...payload, updatedAt: new Date().toISOString() });
      } else {
        demoStore.updateGym(currentGym.id, payload);
      }

      await reloadProfile();
      success('Settings Saved', `${name} business profile updated successfully.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update gym settings.';
      error('Error', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold text-navy-900 tracking-tight">Facility Settings & Branding</h2>
        <p className="text-xs text-navy-500 mt-0.5">
          Configure business details, GSTIN, receipt headers, and branch metadata
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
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
              label="Member ID Prefix"
              value={memberPrefix}
              onChange={(e) => setMemberPrefix(e.target.value)}
              helperText="e.g. YF"
              required
            />
          </div>
        </Card>

        {/* Multi-Tenant Security Info */}
        <div className="p-4 rounded-xl bg-brand-50/60 border border-brand-200/80 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-brand-600 flex-shrink-0 mt-0.5" />
          <div className="text-xs">
            <p className="font-semibold text-brand-900">Tenant Isolation Policy</p>
            <p className="text-brand-800 mt-0.5 leading-relaxed">
              This gym's records are partitioned under unique identifier{' '}
              <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-brand-200 text-brand-900 font-bold">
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
    </div>
  );
};
