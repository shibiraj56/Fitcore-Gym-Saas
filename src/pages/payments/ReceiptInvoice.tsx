import React from 'react';
import {
  CheckCircle2,
  CreditCard,
  User,
  Calendar,
  Receipt,
  ShieldCheck,
  Building2,
  Phone,
  Mail,
  MapPin,
} from 'lucide-react';
import { Payment } from '../../types/finance';
import { Gym } from '../../types/gym';
import { formatCurrency, formatDate } from '../../utils/formatters';

interface ReceiptInvoiceProps {
  payment: Payment;
  gym: Gym | null;
  isPrintVersion?: boolean;
}

export const ReceiptInvoice: React.FC<ReceiptInvoiceProps> = ({
  payment,
  gym,
  isPrintVersion = false,
}) => {
  // Format gym address safely without undefined or trailing commas
  const addressParts = [gym?.address, gym?.city, gym?.state, gym?.pincode]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part && part.length > 0));
  const fullAddress = addressParts.join(', ');

  // Format payment method display
  const paymentMethodMap: Record<string, string> = {
    cash: 'Cash Payment',
    upi: 'UPI / QR Transfer',
    card: 'Credit / Debit Card',
    bank_transfer: 'Bank Transfer / IMPS',
  };
  const formattedMethod =
    paymentMethodMap[payment.paymentMethod.toLowerCase()] ||
    payment.paymentMethod.toUpperCase();

  const isPaid = payment.status === 'paid';

  return (
    <div
      className={`bg-white text-slate-900 font-sans leading-relaxed ${
        isPrintVersion
          ? 'w-full max-w-[186mm] mx-auto p-0'
          : 'p-7 sm:p-8 rounded-2xl border border-slate-200/80 shadow-md max-w-3xl mx-auto'
      }`}
    >
      {/* Top Pro Header Accent */}
      <div className="h-1.5 w-full bg-gradient-to-r from-violet-600 via-indigo-600 to-violet-500 rounded-t mb-6" />

      {/* 1. Header & Brand Lockup */}
      <div className="fitcore-print-section pb-6 border-b border-slate-200 flex flex-col sm:flex-row items-start justify-between gap-6">
        {/* Gym / Facility Identity */}
        <div className="min-w-0 flex-1">
          {/* Gym Brand Lockup: Logo and Gym Name side by side */}
          <div className="flex items-center gap-4 sm:gap-5 mb-3">
            <img
              src={gym?.logoUrl || '/gymstack-logo.png'}
              alt={gym?.name || 'Facility Logo'}
              className="h-20 sm:h-24 max-h-24 w-auto max-w-[240px] sm:max-w-[280px] object-contain rounded-xl flex-shrink-0"
              onError={(e) => {
                const target = e.currentTarget as HTMLImageElement;
                if (!target.src.endsWith('/gymstack-logo.png')) {
                  target.src = '/gymstack-logo.png';
                }
              }}
            />
            <div className="min-w-0">
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight leading-tight">
                {gym?.name?.trim() || 'Gym Facility'}
              </h2>
              {gym?.tagline?.trim() && (
                <p className="text-xs sm:text-sm text-slate-500 font-medium italic mt-0.5">
                  {gym.tagline.trim()}
                </p>
              )}
            </div>
          </div>

          {fullAddress && (
            <p className="text-xs text-slate-600 mt-2 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
              <span>{fullAddress}</span>
            </p>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-xs text-slate-600">
            {gym?.phone?.trim() && (
              <span className="flex items-center gap-1">
                <Phone className="w-3 h-3 text-slate-400" />
                {gym.phone.trim()}
              </span>
            )}
            {gym?.email?.trim() && (
              <span className="flex items-center gap-1">
                <Mail className="w-3 h-3 text-slate-400" />
                {gym.email.trim()}
              </span>
            )}
          </div>

          {gym?.taxNumber?.trim() && (
            <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-mono font-bold tracking-wide">
              <span>GSTIN:</span>
              <span className="font-semibold text-slate-900">{gym.taxNumber.trim()}</span>
            </div>
          )}
        </div>

        {/* Invoice Title & Key Meta */}
        <div className="text-left sm:text-right flex-shrink-0 flex flex-col items-start sm:items-end">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black tracking-wider uppercase bg-emerald-50 text-emerald-700 border border-emerald-200/80 shadow-xs mb-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>{isPaid ? 'PAID & SETTLED' : payment.status.toUpperCase()}</span>
          </div>

          <h1 className="text-xl sm:text-2xl font-black text-slate-900 uppercase tracking-tight">
            PAYMENT RECEIPT
          </h1>

          <div className="mt-3 space-y-1 text-xs text-slate-600">
            <p className="flex items-center sm:justify-end gap-1.5">
              <span className="text-slate-400 font-medium">Receipt No:</span>
              <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                {payment.receiptNumber}
              </span>
            </p>
            <p className="flex items-center sm:justify-end gap-1.5">
              <span className="text-slate-400 font-medium">Issue Date:</span>
              <span className="font-semibold text-slate-800">
                {formatDate(payment.date)}
              </span>
            </p>
            <p className="text-[11px] text-slate-400 font-medium mt-1">
              Official Tax Invoice & Receipt
            </p>
          </div>
        </div>
      </div>

      {/* 2. Billed To & Payment Details - Executive 2-Card Layout */}
      <div className="fitcore-print-section py-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Member Details Card */}
        <div className="bg-slate-50/70 border border-slate-200/80 rounded-xl p-4">
          <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase mb-2">
            <User className="w-3.5 h-3.5 text-slate-400" />
            <span>Billed To (Member)</span>
          </div>
          <p className="text-base font-extrabold text-slate-900 leading-snug">
            {payment.memberName}
          </p>
          <div className="flex items-center gap-2 mt-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 text-xs font-mono font-bold">
              ID: {payment.memberNumber}
            </span>
            <span className="text-xs text-slate-500 font-medium">
              Registered Member
            </span>
          </div>
        </div>

        {/* Payment & Audit Card */}
        <div className="bg-slate-50/70 border border-slate-200/80 rounded-xl p-4">
          <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase mb-2">
            <CreditCard className="w-3.5 h-3.5 text-slate-400" />
            <span>Payment Summary</span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 font-medium">Payment Mode:</span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-white border border-slate-200 font-bold text-slate-800">
              {formattedMethod}
            </span>
          </div>
          {payment.transactionReference?.trim() && (
            <div className="flex items-center justify-between text-xs mt-1.5">
              <span className="text-slate-500 font-medium">Txn Reference:</span>
              <span className="font-mono font-semibold text-slate-700 truncate max-w-[160px]">
                {payment.transactionReference.trim()}
              </span>
            </div>
          )}
          {payment.recordedBy?.trim() && (
            <div className="flex items-center justify-between text-xs mt-1.5">
              <span className="text-slate-500 font-medium">Received By:</span>
              <span className="font-medium text-slate-800">
                {payment.recordedBy.trim()}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 3. Itemized Services Table */}
      <div className="fitcore-print-section my-2">
        <div className="overflow-hidden rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100/90 text-slate-700 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                <th className="py-3 px-4 w-12 text-center">#</th>
                <th className="py-3 px-4">Membership Plan / Service Details</th>
                <th className="py-3 px-4 text-center">Category</th>
                <th className="py-3 px-4 text-right">Amount (INR)</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors">
                <td className="py-4 px-4 text-center font-mono font-bold text-slate-400 align-top">
                  01
                </td>
                <td className="py-4 px-4 align-top">
                  <p className="font-bold text-sm text-slate-900">
                    {payment.planName?.trim() || 'Gym Membership Subscription'}
                  </p>
                  {payment.notes?.trim() && (
                    <p className="text-xs text-slate-500 mt-1 italic">
                      Note: {payment.notes.trim()}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-400 mt-1">
                    Direct Gym Facility Access & Training Amenities
                  </p>
                </td>
                <td className="py-4 px-4 text-center align-top">
                  <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-violet-50 text-violet-700 border border-violet-100">
                    Fitness Pass
                  </span>
                </td>
                <td className="py-4 px-4 text-right font-mono font-black text-sm text-slate-900 align-top">
                  {formatCurrency(payment.amount)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Settlement & Summary Box */}
        <div className="flex justify-end mt-4">
          <div className="w-full sm:w-80 space-y-2">
            <div className="flex justify-between text-xs text-slate-600 px-2 py-0.5">
              <span className="font-medium">Subtotal Amount:</span>
              <span className="font-mono font-bold text-slate-800">
                {formatCurrency(payment.amount)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-slate-500 px-2 py-0.5 border-b border-slate-200 pb-2">
              <span className="font-medium">Applicable Taxes (GST):</span>
              <span className="font-mono text-slate-600">₹0.00 (Nil)</span>
            </div>

            {/* Total Highlight Card */}
            <div className="flex justify-between items-center bg-slate-900 text-white p-3.5 rounded-xl shadow-xs">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Total Amount Settled
                </p>
                <p className="text-[10px] text-emerald-400 font-medium">
                  Payment Received in Full
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-xl font-black text-white">
                  {formatCurrency(payment.amount)}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-emerald-700 bg-emerald-50/80 border border-emerald-200/60 px-3 py-1.5 rounded-lg font-semibold">
              <span className="flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Balance Due:
              </span>
              <span className="font-mono font-bold">₹0.00 (Fully Settled)</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Terms, Digital Verification & Signatory Section */}
      <div className="fitcore-print-section pt-5 border-t border-slate-200 flex flex-col sm:flex-row items-end justify-between gap-6 text-xs mt-6">
        <div className="max-w-md text-slate-500 space-y-1.5">
          <div className="flex items-center gap-1.5 text-slate-800 font-bold text-xs">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Thank you for choosing {gym?.name?.trim() || 'us'}! Keep fit & healthy.</span>
          </div>
          <p className="text-[10px] text-slate-400 leading-relaxed">
            This is a computer-generated, digitally verified payment receipt for gym services. Subscriptions are non-transferable and subject to facility guidelines.
          </p>
        </div>

        <div className="text-center flex-shrink-0 w-full sm:w-auto">
          <div className="w-48 border-b-2 border-slate-300 mx-auto mb-1.5" />
          <p className="text-[11px] font-extrabold text-slate-900 uppercase tracking-wider">
            Authorized Signatory
          </p>
          <p className="text-[10px] text-slate-500 font-semibold mt-0.5">
            {gym?.name?.trim() || 'Gym Management'}
          </p>
        </div>
      </div>

      {/* 5. Attribution Footer */}
      <div className="fitcore-print-section mt-6 pt-3 border-t border-slate-100 flex items-center justify-between text-[9px] text-slate-400">
        <span>GymStack Gym Management Platform</span>
        <span>Powered by SR CODE LABS</span>
      </div>
    </div>
  );
};
