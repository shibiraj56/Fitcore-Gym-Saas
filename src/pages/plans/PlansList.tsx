import React, { useState, useEffect } from 'react';
import { Tags, Plus, Check, Edit2, Shield, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { planService } from '../../services/planService';
import { MembershipPlan } from '../../types/membership';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Card } from '../../components/common/Card';
import { AddEditPlanModal } from './AddEditPlanModal';
import { useToast } from '../../context/ToastContext';
import { formatCurrency } from '../../utils/formatters';

export const PlansList: React.FC = () => {
  const { currentGym, userProfile, isDemoMode } = useAuth();
  const { success, error } = useToast();

  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<MembershipPlan | null>(null);

  // Strict tenant resolution: never fall back to hardcoded default gym in live mode
  const gymId = (isDemoMode ? currentGym?.id : userProfile?.gymId || currentGym?.id) || '';

  const fetchPlans = async () => {
    setLoading(true);
    try {
      const data = await planService.getPlans(gymId);
      setPlans(data);
    } catch (err) {
      error('Error', 'Failed to load plans');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlans();
  }, [gymId]);

  const handleSavePlan = async (data: Partial<MembershipPlan>) => {
    try {
      if (selectedPlan) {
        await planService.updatePlan(gymId, selectedPlan.id, data);
        success('Plan Updated', `${data.name} configuration updated.`);
      } else {
        await planService.addPlan(gymId, data as any);
        success('Plan Created', `${data.name} created for ${currentGym?.name}.`);
      }
      fetchPlans();
    } catch (err) {
      error('Error', 'Could not save plan.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Membership Packages</h2>
          <p className="text-xs text-navy-400 mt-0.5">
            Configured subscriptions for {currentGym?.name} ({plans.length} active plans)
          </p>
        </div>
        <Button
          onClick={() => {
            setSelectedPlan(null);
            setIsModalOpen(true);
          }}
          leftIcon={<Plus className="w-4 h-4" />}
        >
          Create New Plan
        </Button>
      </div>

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {plans.map((plan) => (
          <div
            key={plan.id}
            className={`rounded-2xl border transition-all bg-surface-card p-6 shadow-subtle flex flex-col justify-between hover:shadow-violet-subtle hover:border-brand-500/40 ${
              plan.isActive ? 'border-surface-border' : 'border-dashed border-surface-border/60 opacity-60'
            }`}
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-brand-300 bg-brand-500/20 border border-brand-500/30 px-2.5 py-0.5 rounded-full shadow-violet-subtle">
                  {plan.durationDays} Days Pass
                </span>
                <Badge variant={plan.isActive ? 'active' : 'inactive'}>
                  {plan.isActive ? 'Active' : 'Archived'}
                </Badge>
              </div>

              <h3 className="text-lg font-bold text-white mt-3">{plan.name}</h3>
              <p className="text-xs text-navy-400 mt-1 min-h-[36px] line-clamp-2 leading-relaxed">
                {plan.description || 'Standard membership with floor access.'}
              </p>

              <div className="mt-4 pt-4 border-t border-surface-border flex items-baseline gap-1">
                <span className="text-2xl sm:text-3xl font-extrabold text-white">
                  {formatCurrency(plan.price)}
                </span>
                <span className="text-xs text-navy-400 font-medium">/ {plan.durationDays} days</span>
              </div>

              {/* Features list */}
              <div className="mt-5 space-y-2">
                <p className="text-[11px] font-bold text-brand-300 uppercase tracking-wider">
                  Included Privileges:
                </p>
                {plan.features?.map((f, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs text-navy-300">
                    <Check className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-surface-border flex items-center justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedPlan(plan);
                  setIsModalOpen(true);
                }}
                leftIcon={<Edit2 className="w-3.5 h-3.5" />}
              >
                Configure
              </Button>
            </div>
          </div>
        ))}
      </div>

      <AddEditPlanModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSavePlan}
        plan={selectedPlan}
      />
    </div>
  );
};
