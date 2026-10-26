import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Printer, MessageSquare } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { Button } from '../../components/common/Button';
import { Payment } from '../../types/finance';
import { Gym } from '../../types/gym';
import { Member } from '../../types/member';
import { useToast } from '../../context/ToastContext';
import { notificationService } from '../../services/notificationService';
import { ReceiptInvoice } from './ReceiptInvoice';

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  payment: Payment | null;
  gym: Gym | null;
  member?: Member | null;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  isOpen,
  onClose,
  payment,
  gym,
  member,
}) => {
  const { success, error } = useToast();
  const isPrintingRef = useRef(false);

  // Automatically detach print styles when print dialog closes or modal unmounts
  useEffect(() => {
    const handleAfterPrint = () => {
      isPrintingRef.current = false;
      document.body.classList.remove('printing-receipt');
    };

    window.addEventListener('afterprint', handleAfterPrint);

    return () => {
      window.removeEventListener('afterprint', handleAfterPrint);
      document.body.classList.remove('printing-receipt');
      isPrintingRef.current = false;
    };
  }, []);

  // Ensure body print class is removed whenever modal closes
  useEffect(() => {
    if (!isOpen) {
      document.body.classList.remove('printing-receipt');
      isPrintingRef.current = false;
    }
  }, [isOpen]);

  if (!payment) return null;

  const handlePrint = () => {
    if (isPrintingRef.current) return;
    isPrintingRef.current = true;

    // Attach print class to body so @media print reveals the isolated invoice
    document.body.classList.add('printing-receipt');

    // Give browser a tick to apply layout changes before opening system print dialog
    requestAnimationFrame(() => {
      window.print();
      // Fallback timeout in case afterprint event is delayed
      setTimeout(() => {
        isPrintingRef.current = false;
      }, 500);
    });
  };

  const handleShareWhatsApp = () => {
    if (!payment) return;
    const phone = member?.phone || '';
    const res = notificationService.openReceiptWhatsAppDraft({
      gymName: gym?.name || 'GymStack Facility',
      gymPhone: gym?.phone || '',
      payment,
      memberPhone: phone,
      receiptUrl: `${window.location.origin}/payments`,
    });

    if (res.success) {
      success('WhatsApp Draft Opened', `Prepared receipt draft for ${payment.memberName} in WhatsApp.`);
    } else {
      error('Cannot Open WhatsApp', res.error || 'Member has no valid phone number on record.');
    }
  };

  return (
    <>
      {/* On-Screen Modal Dialog */}
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Payment Receipt"
        description={`Receipt ID: ${payment.receiptNumber}`}
        size="lg"
        footer={
          <div className="flex items-center justify-between w-full no-print">
            <Button variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleShareWhatsApp}
                leftIcon={<MessageSquare className="w-4 h-4 text-emerald-400" />}
              >
                Send via WhatsApp
              </Button>
              <Button
                size="sm"
                onClick={handlePrint}
                leftIcon={<Printer className="w-4 h-4" />}
              >
                Print Receipt (A4)
              </Button>
            </div>
          </div>
        }
      >
        <div className="no-print">
          <ReceiptInvoice payment={payment} gym={gym} isPrintVersion={false} />
        </div>
      </Modal>

      {/* Dedicated A4 Print Portal (Portalled directly to document.body) */}
      {isOpen &&
        createPortal(
          <div id="fitcore-print-invoice" className="fitcore-print-only">
            <ReceiptInvoice payment={payment} gym={gym} isPrintVersion={true} />
          </div>,
          document.body
        )}
    </>
  );
};
