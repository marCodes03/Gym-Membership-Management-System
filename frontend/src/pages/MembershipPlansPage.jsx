import React, { useCallback, useEffect, useState } from 'react';
import SvgIcon from '../components/common/SvgIcon';
import KebabMenu from '../components/common/KebabMenu';
import StatusBadge from '../components/common/StatusBadge';
import { SkeletonCard, SkeletonTable } from '../components/common/Skeleton';
import PlanDrawer from '../components/drawers/PlanDrawer';
import DeactivatePlanModal from '../components/modals/DeactivatePlanModal';
import { planService } from '../services/plan.service';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { formatPHP } from '../utils/validators';

const STATUS_TABS = [
  { key: 'ALL', label: 'All Plans' },
  { key: 'ACTIVE', label: 'Active' },
  { key: 'INACTIVE', label: 'Inactive' },
];

export default function MembershipPlansPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const canManage = user?.role_code === 'ADMIN' || user?.role_code === 'OWNER';

  const [plans, setPlans] = useState([]);
  const [summary, setSummary] = useState({
    total_plans: 0,
    active_plans: 0,
    total_active_subscribers: 0,
    min_price: 0,
    max_price: 0,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 180);
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState('create');
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [deactivateTarget, setDeactivateTarget] = useState(null);

  const loadPlans = useCallback(async () => {
    setLoading(true);
    try {
      const res = await planService.list({
        search: debouncedSearch.trim() || undefined,
        status: statusFilter,
      });
      setPlans(res.data.plans || []);
      if (res.data.summary) setSummary(res.data.summary);
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, showToast]);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const handleActivatePlan = async (plan) => {
    try {
      await planService.toggleStatus(plan.id, true);
      showToast('success', `'${plan.name}' is now Active and available for member enrollment.`);
      loadPlans();
    } catch (err) {
      showToast('error', err.message);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
  };

  return (
    <div className="space-y-5">
      {/* Staff Read-Only Notice Banner (US-PLAN-04) */}
      {!canManage && (
        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-obsidian flex items-center gap-2.5">
          <SvgIcon name="shield" size={16} className="text-royal" />
          <span>
            <strong>View Only:</strong> Front Desk Staff can browse membership plans and pricing. Contact the Gym Owner or Administrator to add or edit plans.
          </span>
        </div>
      )}

      {/* 4-Card KPI Summary Strip */}
      {loading && plans.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <p className="text-xs font-semibold text-gray-500">Total Plans</p>
            <p className="text-2xl font-bold font-mono-num text-obsidian mt-1.5">
              {summary.total_plans}
            </p>
            <p className="text-[11px] text-gray-500 mt-1">Duration-based access tiers</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <p className="text-xs font-semibold text-gray-500">Active Plans</p>
            <p className="text-2xl font-bold font-mono-num text-emerald-700 mt-1.5">
              {summary.active_plans}
            </p>
            <p className="text-[11px] text-gray-500 mt-1">Available in Member Portal</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <p className="text-xs font-semibold text-gray-500">Active Subscribers</p>
            <p className="text-2xl font-bold font-mono-num text-royal mt-1.5">
              {summary.total_active_subscribers}
            </p>
            <p className="text-[11px] text-gray-500 mt-1">Currently enrolled members</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <p className="text-xs font-semibold text-gray-500">Plan Price Range</p>
            <p className="text-xl font-bold font-mono-num text-obsidian mt-1.5 truncate">
              {summary.total_plans > 0
                ? `${formatPHP(summary.min_price)} – ${formatPHP(summary.max_price)}`
                : '₱0.00'}
            </p>
            <p className="text-[11px] text-gray-500 mt-1">12% BIR VAT-Inclusive</p>
          </div>
        </div>
      )}

      {/* Search, Filter Pills & Primary CTA */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-1 flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1 max-w-sm">
            <SvgIcon
              name="search"
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search plans by name or description..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-gray-50 border border-gray-300 rounded-lg outline-none focus:bg-white focus:border-royal focus:ring-2 focus:ring-royal/15"
            />
          </div>

          <div className="inline-flex items-center p-1 bg-gray-100 rounded-lg self-start">
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-white text-obsidian shadow-sm'
                      : 'text-gunmetal hover:text-obsidian'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => {
              setDrawerMode('create');
              setSelectedPlan(null);
              setDrawerOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white btn-tactile-royal"
          >
            <SvgIcon name="plus" size={16} />
            <span>Add Membership Plan</span>
          </button>
        )}
      </div>

      {/* Plans Table */}
      {loading ? (
        <SkeletonTable rows={4} columns={5} />
      ) : plans.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-12 text-center">
          <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-gray-100 text-gray-500 flex items-center justify-center">
            <SvgIcon name="plans" size={22} />
          </div>
          <h3 className="text-sm font-bold text-obsidian">
            No membership plans match your search or filter.
          </h3>
          <p className="text-xs text-gray-500 mt-1">
            Try clearing your search or switching the status filter.
          </p>
          {(search || statusFilter !== 'ALL') && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 px-4 py-2 rounded-lg text-xs font-semibold border border-gray-300 text-obsidian hover:bg-gray-50"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-visible">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold uppercase tracking-wider text-gunmetal">
                  <th className="px-5 py-3.5">Name</th>
                  <th className="px-5 py-3.5">Duration</th>
                  <th className="px-5 py-3.5">Price (VAT-Inclusive)</th>
                  <th className="px-5 py-3.5">Active Subscribers</th>
                  <th className="px-5 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {plans.map((plan) => (
                  <tr key={plan.id} className="hover:bg-gray-50/80 transition-colors">
                    {/* First Column: Name + Trailing Kebab Menu (UD-015) */}
                    <td className="px-5 py-4 align-top">
                      <div className="flex items-start justify-between gap-3 min-w-[230px]">
                        <div className="min-w-0">
                          <p className="font-semibold text-obsidian">{plan.name}</p>
                          {plan.description && (
                            <p className="text-xs text-gray-500 mt-0.5 line-clamp-2 max-w-md">
                              {plan.description}
                            </p>
                          )}
                        </div>
                        {canManage && (
                          <KebabMenu
                            label={`Actions for ${plan.name}`}
                            items={[
                              {
                                key: 'edit',
                                label: 'Edit Plan',
                                icon: 'edit',
                                onClick: () => {
                                  setDrawerMode('edit');
                                  setSelectedPlan(plan);
                                  setDrawerOpen(true);
                                },
                              },
                              {
                                key: 'duplicate',
                                label: 'Duplicate Plan',
                                icon: 'copy',
                                onClick: () => {
                                  setDrawerMode('duplicate');
                                  setSelectedPlan(plan);
                                  setDrawerOpen(true);
                                  showToast(
                                    'info',
                                    `Duplicating '${plan.name}'. Review the details and click Save Plan.`
                                  );
                                },
                              },
                              {
                                key: 'toggle',
                                label: plan.is_active ? 'Deactivate Plan' : 'Activate Plan',
                                icon: plan.is_active ? 'ban' : 'check-circle',
                                danger: plan.is_active,
                                onClick: () => {
                                  if (plan.is_active) {
                                    setDeactivateTarget(plan);
                                  } else {
                                    handleActivatePlan(plan);
                                  }
                                },
                              },
                            ]}
                          />
                        )}
                      </div>
                    </td>

                    <td className="px-5 py-4 align-top whitespace-nowrap">
                      <span className="inline-flex px-2.5 py-1 rounded-md bg-gray-100 text-obsidian font-mono-num text-xs font-semibold">
                        {plan.duration_days} {plan.duration_days === 1 ? 'Day' : 'Days'}
                      </span>
                    </td>

                    <td className="px-5 py-4 align-top whitespace-nowrap">
                      <p className="font-bold font-mono-num text-obsidian">
                        {formatPHP(plan.price)}
                      </p>
                      <p className="text-[11px] font-mono-num text-gray-500 mt-0.5">
                        Net: {formatPHP(plan.vat_breakdown?.netSales)} • VAT:{' '}
                        {formatPHP(plan.vat_breakdown?.vatAmount)}
                      </p>
                    </td>

                    <td className="px-5 py-4 align-top whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-blue-50 text-royal-dark font-mono-num text-xs font-semibold">
                        {plan.active_subscribers_count}
                      </span>
                    </td>

                    <td className="px-5 py-4 align-top whitespace-nowrap">
                      <StatusBadge variant={plan.is_active ? 'active' : 'inactive'} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <PlanDrawer
        open={drawerOpen}
        mode={drawerMode}
        plan={selectedPlan}
        onClose={() => setDrawerOpen(false)}
        onSuccess={loadPlans}
      />

      <DeactivatePlanModal
        open={Boolean(deactivateTarget)}
        plan={deactivateTarget}
        onClose={() => setDeactivateTarget(null)}
        onSuccess={loadPlans}
      />
    </div>
  );
}
