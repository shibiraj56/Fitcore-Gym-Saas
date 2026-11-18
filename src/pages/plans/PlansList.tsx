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

      {/* Plans Grid - Pricing Card Style */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {plans.map((plan) => {
          const isMostPopular = mostPopularPlan?.id === plan.id && activePlans.length > 1;
          const features = plan.features?.length > 0 ? plan.features : defaultFeatures;

          return (
            <Card
              key={plan.id}
              variant={plan.isActive ? (isMostPopular ? 'premium' : 'default') : 'outlined'}
              className={clsx(
                'flex flex-col transition-all',
                plan.isActive && 'hover:border-[var(--brand-primary)]/40 hover:shadow-[0_0_20px_rgba(139,92,246,0.1)]',
                isMostPopular && 'relative'
              )}
              hoverable={plan.isActive}
            >
              {isMostPopular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10">
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--brand-primary)] text-[var(--text-inverse)] text-[10px] font-bold uppercase tracking-wider shadow-[0_0_20px_var(--brand-glow)]">
                    <Star className="w-3 h-3" />
                    Most Popular
                  </span>
                </div>
              )}

              <div className="flex flex-col flex-1">
                {/* Plan Header */}
                <div className="pb-4 border-b border-[var(--border-primary)]">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold text-[var(--brand-primary)] bg-[var(--brand-subtle)] border border-[var(--brand-primary)]/30 px-2.5 py-0.5 rounded-full shadow-[0_0_20px_var(--brand-glow)]">
                      {plan.durationDays} Days Pass
                    </span>
                    <Badge variant={plan.isActive ? 'active' : 'inactive'}>
                      {plan.isActive ? 'Active' : 'Archived'}
                    </Badge>
                  </div>

                  <h3 className="text-lg font-bold text-[var(--text-primary)]">{plan.name}</h3>
                  <p className="text-xs text-[var(--text-muted)] mt-1 min-h-[36px] line-clamp-2 leading-relaxed">
                    {plan.description || 'Standard membership with floor access.'}
                  </p>
                </div>

                {/* Price Section */}
                <div className="py-4 border-b border-[var(--border-primary)] flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold text-[var(--text-primary)]">
                    {formatCurrency(plan.price)}
                  </span>
                  <span className="text-xs text-[var(--text-muted)] font-medium">/ {plan.durationDays} days</span>
                  {plan.memberCount && plan.memberCount > 0 && (
                    <span className="ml-auto text-[10px] text-[var(--text-muted)] bg-[var(--bg-elevated)] px-2 py-0.5 rounded-full">
                      {plan.memberCount} member{plan.memberCount !== 1 ? 's' : ''}
                    </span>
                  )}
                </div>

                {/* Features list */}
                <div className="py-4 flex-1">
                  <p className="text-[11px] font-bold text-[var(--brand-primary)] uppercase tracking-wider mb-3">
                    Included Privileges:
                  </p>
                  <div className="space-y-2">
                    {features.slice(0, 6).map((f, i) => {
                      const featureIcon = planFeatures.find(p => p.label === f)?.icon || Check;
                      const Icon = featureIcon;
                      return (
                        <div key={i} className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
                          <div className="w-5 h-5 rounded-lg bg-[var(--brand-subtle)] border border-[var(--brand-primary)]/30 flex items-center justify-center flex-shrink-0 text-[var(--brand-primary)]">
                            <Icon className="w-3.5 h-3.5" />
                          </div>
                          <span>{f}</span>
                        </div>
                      );
                    })}
                    {features.length > 6 && (
                      <div className="flex items-start gap-2.5 text-xs text-[var(--text-muted)]">
                        <span className="w-5 h-5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-primary)] flex items-center justify-center flex-shrink-0 text-[var(--text-muted)]">
                          <span className="text-[10px] font-bold">+{features.length - 6}</span>
                        </span>
                        <span>and {features.length - 6} more benefits</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="pt-4 border-t border-[var(--border-primary)] flex items-center justify-end gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedPlan(plan);
                      setIsModalOpen(true);
                    }}
                    leftIcon={<Edit2 className="w-3.5 h-3.5" />}
                    className="flex-1 sm:flex-none"
                  >
                    Configure
                  </Button>
                  {isMostPopular && (
                    <Button
                      size="sm"
                      onClick={() => {
                        setSelectedPlan(plan);
                        setIsModalOpen(true);
                      }}
                      leftIcon={<Star className="w-3.5 h-3.5" />}
                      className="flex-1 sm:flex-none"
                    >
                      Featured
                    </Button>
                  )}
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