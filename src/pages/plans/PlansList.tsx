import React, { useState, useEffect } from 'react';
import { Tags, Plus, Check, Edit2, Shield, Sparkles, Star, Users, Dumbbell, Clock, Wifi, Lock, Heart } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { planService } from '../../services/planService';
import { MembershipPlan } from '../../types/membership';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Card } from '../../components/common/Card';
import { AddEditPlanModal } from './AddEditPlanModal';
import { useToast } from '../../context/ToastContext';
import { formatCurrency } from '../../utils/formatters';
import { clsx } from 'clsx';

const planFeatures = [
  { icon: Dumbbell, label: 'Floor & Equipment Access' },
  { icon: Users, label: 'Group Classes Included' },
  { icon: Clock, label: 'Peak Hours Access' },
  { icon: Wifi, label: 'Member App Access' },
  { icon: Heart, label: 'Health Tracking' },
  { icon: Lock, label: 'Locker Access' },
  { icon: Sparkles, label: 'Premium Amenities' },
  { icon: Star, label: 'Personal Training Sessions' },
];

const defaultFeatures = [
  'Floor & Equipment Access',
  'Group Classes Included',
  'Member App Access',
];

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
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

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

  const activePlans = plans.filter((p) => p.isActive);
  const mostPopularPlan = activePlans.length > 0 ? activePlans.reduce((prev, curr) => (prev.memberCount || 0) > (curr.memberCount || 0) ? prev : curr) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">Workout Plans</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Configured membership packages for {currentGym?.name} ({activePlans.length} active plans)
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

      {/* Plans Grid - Compact Pricing Card Style (Short Box Size, 4-column balanced grid) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {plans.map((plan) => {
          const isMostPopular = mostPopularPlan?.id === plan.id && activePlans.length > 1;
          const features = plan.features?.length > 0 ? plan.features : defaultFeatures;

          return (
            <Card
              key={plan.id}
              variant={plan.isActive ? (isMostPopular ? 'premium' : 'default') : 'outlined'}
              noPadding
              className={clsx(
                'flex flex-col transition-all',
                plan.isActive && 'hover:border-[#7C3AED]/40 hover:shadow-[0_4px_16px_rgba(124,58,237,0.08)]'
              )}
              hoverable={plan.isActive}
            >
              {/* Top Banner Ribbon - 100% inside card, impossible to clip */}
              {isMostPopular && (
                <div className="bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] text-white text-[11px] font-bold uppercase tracking-wider py-1.5 px-3 flex items-center justify-center gap-1.5 shadow-xs">
                  <Star className="w-3.5 h-3.5 fill-white text-white" />
                  Most Popular Package
                </div>
              )}

              <div className="p-3.5 sm:p-4 flex flex-col flex-1 justify-between">
                <div>
                  {/* Plan Header */}
                  <div className="flex items-center justify-between gap-1.5 mb-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-bold text-[#7C3AED] bg-[#F3EEFF] border border-[#7C3AED]/20 px-2 py-0.5 rounded-full">
                        {plan.durationDays} Days Pass
                      </span>
                      {isMostPopular && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#7C3AED] text-white text-[10px] font-extrabold uppercase tracking-wider shadow-sm">
                          <Star className="w-3 h-3 fill-white text-white" />
                          Most Popular
                        </span>
                      )}
                    </div>
                    <Badge variant={plan.isActive ? 'active' : 'inactive'} size="sm">
                      {plan.isActive ? 'Active' : 'Archived'}
                    </Badge>
                  </div>

                  <h3 className="text-sm font-bold text-[#171827] leading-snug truncate">{plan.name}</h3>
                  <p className="text-[11px] text-[#667085] mt-0.5 truncate leading-normal">
                    {plan.description || 'Standard membership with floor access.'}
                  </p>

                  {/* Price Section */}
                  <div className="my-2.5 py-1.5 border-y border-[#E8EAF1] flex items-baseline justify-between">
                    <div className="flex items-baseline gap-1">
                      <span className="text-xl font-black text-[#171827]">
                        {formatCurrency(plan.price)}
                      </span>
                      <span className="text-xs text-[#667085] font-medium">/{plan.durationDays}d</span>
                    </div>
                    {plan.memberCount && plan.memberCount > 0 ? (
                      <span className="text-[10px] text-[#667085] bg-[#F8F9FC] border border-[#E8EAF1] px-2 py-0.5 rounded-full font-medium">
                        {plan.memberCount} member{plan.memberCount !== 1 ? 's' : ''}
                      </span>
                    ) : null}
                  </div>

                  {/* Features list (compact - 2 items to keep height short) */}
                  <div className="space-y-1 mb-2.5">
                    {features.slice(0, 2).map((f, i) => (
                      <div key={i} className="flex items-center gap-1.5 text-xs text-[#475467]">
                        <div className="w-3.5 h-3.5 rounded bg-[#F3EEFF] border border-[#7C3AED]/20 flex items-center justify-center flex-shrink-0 text-[#7C3AED]">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </div>
                        <span className="truncate">{f}</span>
                      </div>
                    ))}
                    {features.length > 2 && (
                      <p className="text-[10px] text-[#667085] pl-5 font-medium">
                        +{features.length - 2} more privileges
                      </p>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="pt-2 border-t border-[#E8EAF1]">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedPlan(plan);
                      setIsModalOpen(true);
                    }}
                    leftIcon={<Edit2 className="w-3.5 h-3.5" />}
                    className="w-full text-xs h-7.5"
                  >
                    Configure
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {plans.length === 0 && (
        <div className="text-center py-16 bg-[var(--bg-card)] border border-dashed border-[var(--border-primary)] rounded-2xl">
          <Tags className="w-14 h-14 text-[var(--text-muted)] mx-auto mb-4 opacity-60" />
          <p className="text-xs font-semibold text-[var(--text-secondary)]">No membership plans configured</p>
          <p className="text-[11px] text-[var(--text-muted)] mt-1">Create your first workout plan to get started.</p>
        </div>
      )}

      <AddEditPlanModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSavePlan}
        plan={selectedPlan}
      />
    </div>
  );
};