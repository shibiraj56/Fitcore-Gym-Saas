import React from 'react';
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

  // Format gym contact line
  const contactParts: string[] = [];
  if (gym?.phone?.trim()) contactParts.push(`Phone: ${gym.phone.trim()}`);
  if (gym?.email?.trim()) contactParts.push(`Email: ${gym.email.trim()}`);
  const contactLine = contactParts.join('  •  ');

  // Format payment method display
  const paymentMethodMap: Record<string, string> = {
    cash: 'Cash',
    upi: 'UPI Transfer',
    card: 'Credit / Debit Card',
    bank_transfer: 'Bank Transfer / NEFT',
  };
  const formattedMethod =
    paymentMethodMap[payment.paymentMethod.toLowerCase()] ||
    payment.paymentMethod.toUpperCase();

  return (
    <div
      className={`bg-white text-slate-900 font-sans leading-relaxed ${
        isPrintVersion
          ? 'w-full max-w-[186mm] mx-auto p-0'
          : 'p-6 rounded-xl border border-surface-border shadow-sm'
      }`}
    >
      {/* 1. Header & Brand Section */}
      <div className="fitcore-print-section pb-4 border-b-2 border-slate-800 flex items-start justify-between gap-4">
        {/* Gym / Facility Identity */}
        <div className="min-w-0 flex-1">
          {/* Gym Logo (if available) */}
          {gym?.logoUrl ? (
            <div className="mb-2">
              <img
                src={gym.logoUrl}
                alt={gym.name}
                className="h-12 max-h-12 w-auto max-w-[160px] object-contain rounded"
              />
            </div>
          ) : (
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-[10px] font-black tracking-widest uppercase bg-slate-900 text-white px-2 py-0.5 rounded">
                GYMSTACK
              </span>
              <span className="text-[10px] text-slate-500 font-semibold tracking-wide uppercase">
                Official Receipt
              </span>
            </div>
          )}

          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            {gym?.name?.trim() || 'Gym Facility'}
          </h2>

          {gym?.tagline?.trim() && (
            <p className="text-xs text-slate-600 italic mt-0.5">{gym.tagline.trim()}</p>
          )}

          {fullAddress && <p className="text-xs text-slate-600 mt-1">{fullAddress}</p>}

          {contactLine && <p className="text-xs text-slate-600 mt-0.5">{contactLine}</p>}

          {gym?.taxNumber?.trim() && (
            <p className="text-xs font-mono font-bold text-slate-800 mt-1">
              GSTIN: <span className="font-semibold">{gym.taxNumber.trim()}</span>
            </p>
          )}
        </div>

        {/* Invoice Title & Key Meta */}
        <div className="text-right flex-shrink-0">
          <h1 className="text-lg sm:text-xl font-black text-slate-900 uppercase tracking-wider">
            PAYMENT RECEIPT
          </h1>
          <div className="inline-block mt-1 px-2.5 py-0.5 rounded border border-emerald-600 bg-emerald-50 text-emerald-800 text-[11px] font-extrabold uppercase tracking-wider">
            {payment.status === 'paid' ? 'PAID / SETTLED' : payment.status.toUpperCase()}
          </div>
          <p className="text-xs font-mono font-bold text-slate-900 mt-2">
            No: {payment.receiptNumber}
          </p>
          <p className="text-xs text-slate-600 mt-0.5">
            Date: {formatDate(payment.date)}
          </p>
          <p className="text-[10px] text-slate-400 font-medium mt-1">
            GymStack Platform
          </p>
        </div>
      </div>

      {/* 2. Billed To & Transaction Audit Grid */}
      <div className="fitcore-print-section py-4 border-b border-slate-200 grid grid-cols-2 gap-6 text-xs">
        <div>
          <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
            Billed To (Member)
          </p>
          <p className="text-sm font-bold text-slate-900 mt-1">
            {payment.memberName}
          </p>
          <p className="text-xs font-mono text-slate-600 mt-0.5">
            Member ID: {payment.memberNumber}
          </p>
        </div>

        <div className="text-right">
          <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
            Payment Details
          </p>
          <p className="text-xs font-bold text-slate-800 mt-1">
            Mode: {formattedMethod}
          </p>
          {payment.transactionReference?.trim() && (
            <p className="text-xs font-mono text-slate-600 mt-0.5">
              Txn Ref: {payment.transactionReference.trim()}
            </p>
          )}
          {payment.recordedBy?.trim() && (
            <p className="text-xs text-slate-500 mt-0.5">
              Received By: {payment.recordedBy.trim()}
            </p>
          )}
        </div>
      </div>

      {/* 3. Itemized Table */}
      <div className="fitcore-print-section my-4">
        <table className="w-full text-left text-xs border border-slate-200 border-collapse">
          <thead>
            <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-200">
              <th className="py-2.5 px-3 w-12 text-center border-r border-slate-200">#</th>
              <th className="py-2.5 px-3 border-r border-slate-200">Description / Package</th>
              <th className="py-2.5 px-3 text-right">Amount (INR)</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-slate-200">
              <td className="py-3 px-3 text-center font-mono text-slate-500 border-r border-slate-200 align-top">
                1
              </td>
              <td className="py-3 px-3 border-r border-slate-200">
                <p className="font-bold text-slate-900">
                  {payment.planName?.trim() || 'Gym Membership Subscription'}
                </p>
                {payment.notes?.trim() && (
                  <p className="text-[11px] text-slate-600 mt-0.5 italic">
                    Note: {payment.notes.trim()}
                  </p>
                )}
              </td>
              <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 align-top">
                {formatCurrency(payment.amount)}
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr className="border-b border-slate-200 bg-slate-50/50">
              <td colSpan={2} className="py-2 px-3 text-right font-semibold text-slate-700 border-r border-slate-200">
                Subtotal:
              </td>
              <td className="py-2 px-3 text-right font-mono font-semibold text-slate-800">
                {formatCurrency(payment.amount)}
              </td>
            </tr>
            <tr className="bg-slate-100/80 font-bold border-t-2 border-slate-800">
              <td colSpan={2} className="py-2.5 px-3 text-right text-xs uppercase tracking-wide text-slate-900 border-r border-slate-200">
                Total Amount Settled:
              </td>
              <td className="py-2.5 px-3 text-right font-mono text-sm text-slate-900">
                {formatCurrency(payment.amount)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* 4. Restrained Footer & Signatory Area */}
      <div className="fitcore-print-section pt-4 border-t border-slate-200 flex items-end justify-between gap-6 text-xs mt-6">
        <div className="max-w-sm text-slate-500 space-y-1">
          <p className="text-[11px] font-semibold text-slate-700">
            Thank you for choosing {gym?.name?.trim() || 'us'}! Keep fit & healthy.
          </p>
          <p className="text-[10px] text-slate-400 leading-tight">
            This is a computer-generated receipt for gym services. Subscriptions are non-transferable and subject to facility guidelines.
          </p>
        </div>

        <div className="text-center flex-shrink-0">
          <div className="w-44 border-b border-slate-400 mb-1" />
          <p className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
            Authorized Signatory
          </p>
          <p className="text-[10px] text-slate-500 font-medium">
            {gym?.name?.trim() || 'Gym Management'}
          </p>
        </div>
      </div>

      {/* 5. Attribution Footer */}
      <div className="fitcore-print-section mt-4 pt-2 border-t border-slate-100 flex items-center justify-between text-[9px] text-slate-400">
        <span>GymStack Gym Management Platform</span>
        <span>Powered by SR CODE LABS</span>
      </div>
    </div>
  );
};
