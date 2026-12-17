import React, { useCallback, useEffect, useState } from 'react';
import SvgIcon from '../components/common/SvgIcon';
import KebabMenu from '../components/common/KebabMenu';
import StatusBadge from '../components/common/StatusBadge';
import { SkeletonCard, SkeletonTable } from '../components/common/Skeleton';
import SubscriptionDrawer from '../components/drawers/SubscriptionDrawer';
import { ApproveRequestModal } from '../components/modals/SubscriptionActionModals';
import { MemberPassModal } from '../components/modals/QrAttendanceModals';
import { dashboardService } from '../services/executive.service';
import { planService } from '../services/plan.service';
import { useNotifications } from '../context/NotificationContext';
import { useToast } from '../context/ToastContext';
import { formatShortDate } from '../utils/subscriptionMath';
import { formatPHP } from '../utils/validators';

const PERIODS = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: 'Last 7 Days' },
  { key: 'month', label: 'This Month' },
  { key: 'all', label: 'All Time' },
];

export default function DashboardPage({ onNavigate }) {
  const { showToast } = useToast();
  const { notifications, unreadCount, markAsRead } = useNotifications();
  const [period, setPeriod] = useState('today');
  const [data, setData] = useState(null);
  const [activePlans, setActivePlans] = useState([]);
  const [loading, setLoading] = useState(true);

  const [approveMember, setApproveMember] = useState(null);
  const [renewMember, setRenewMember] = useState(null);
  const [passMember, setPassMember] = useState(null);

  useEffect(() => {
    planService
      .list({ status: 'ACTIVE' })
      .then((res) => setActivePlans(res.data.plans || []))
      .catch(() => {});
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await dashboardService.getSummary(period);
      setData(res.data);
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [period, showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const kpis = data?.kpis || {};
  const peakHours = data?.peak_hours || [];
  const planDist = data?.plan_distribution || [];
  const actionItems = data?.action_items || [];
  const maxHourly = Math.max(1, ...peakHours.map((h) => h.checkins));

  return (
    <div className="space-y-6">
      {/* Timeframe Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs text-gray-500">
            Live membership lifecycle, revenue plans, and Two-Way QR attendance overview.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-white border border-gray-200 rounded-xl self-start">
          {PERIODS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setPeriod(p.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                period === p.key
                  ? 'bg-obsidian text-white'
                  : 'text-gunmetal hover:text-obsidian'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      {loading && !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <p className="text-xs font-semibold text-gray-500">Active Memberships</p>
            <p className="text-2xl font-bold font-mono-num text-emerald-700 mt-1.5">
              {kpis.active_memberships ?? 0}
            </p>
            <p className="text-[11px] font-mono-num text-gray-500 mt-1">
              +{kpis.new_enrollments_in_period ?? 0} new in selected period
            </p>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <p className="text-xs font-semibold text-gray-500">Pending Plan Requests</p>
            <p className="text-2xl font-bold font-mono-num text-amber-700 mt-1.5">
              {kpis.pending_requests ?? 0}
            </p>
            <p className="text-[11px] text-gray-500 mt-1">Awaiting front-desk activation</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <p className="text-xs font-semibold text-gray-500">Total QR Check-Ins</p>
            <p className="text-2xl font-bold font-mono-num text-royal mt-1.5">
              {kpis.total_checkins ?? 0}
            </p>
            <p className="text-[11px] font-mono-num text-gray-500 mt-1">
              {kpis.self_checkins ?? 0} Self QR • {kpis.staff_checkins ?? 0} Staff Scans
            </p>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <p className="text-xs font-semibold text-gray-500">
              Expiring Soon (≤ {data?.expiring_soon_days || 3} Days) &amp; Frozen
            </p>
            <p className="text-2xl font-bold font-mono-num text-obsidian mt-1.5">
              {(kpis.expiring_soon_count ?? 0) + (kpis.frozen_count ?? 0)}
            </p>
            <p className="text-[11px] font-mono-num text-gray-500 mt-1">
              {kpis.expiring_soon_count ?? 0} Expiring • {kpis.frozen_count ?? 0} Frozen
            </p>
          </div>
        </div>
      )}

      {/* Charts + Recent Notifications Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Peak Check-In Hours Bar Chart (6 AM - 10 PM) */}
        <div className="lg:col-span-7 bg-white border border-gray-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-obsidian">Peak Check-In Hours (6 AM – 10 PM)</h2>
              <p className="text-xs text-gray-500">Verified QR entries grouped by Manila local hour</p>
            </div>
            <span className="text-xs font-mono-num font-semibold text-royal">
              {kpis.total_checkins ?? 0} total
            </span>
          </div>

          <div className="h-44 flex items-end gap-1.5 pt-4">
            {peakHours.map((bucket) => {
              const heightPct = bucket.checkins > 0 ? Math.max(12, Math.round((bucket.checkins / maxHourly) * 100)) : 4;
              return (
                <div
                  key={bucket.hour_24}
                  className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end"
                  title={`${bucket.label}: ${bucket.checkins} check-in(s)`}
                >
                  <div
                    className={`w-full rounded-t-md transition-all ${
                      bucket.checkins > 0 ? 'bg-royal' : 'bg-gray-200'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                  <span className="text-[9px] font-mono-num text-gray-500 whitespace-nowrap">
                    {bucket.hour_24 % 2 === 0 ? bucket.label.replace(' ', '') : ''}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Active Plan Distribution + Recent Notifications */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-obsidian">Active Plan Distribution</h2>
            <div className="space-y-2.5">
              {planDist.map((p) => (
                <div key={p.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-obsidian">{p.name}</span>
                    <span className="font-mono-num text-gray-600">
                      {p.active_count} ({p.percentage}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-gray-100 overflow-hidden">
                    <div
                      className="h-full bg-royal rounded-full"
                      style={{ width: `${Math.max(p.active_count > 0 ? 6 : 0, p.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Live Recent Notifications Panel */}
          <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-obsidian">Recent Notifications</h2>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono-num font-semibold bg-blue-50 text-royal">
                {unreadCount} Unread
              </span>
            </div>
            {notifications.length === 0 ? (
              <p className="text-xs text-gray-500">No recent alerts yet.</p>
            ) : (
              <div className="divide-y divide-gray-100 max-h-48 overflow-y-auto">
                {notifications.slice(0, 4).map((n) => (
                  <div key={n.id} className="py-2.5 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-obsidian truncate">
                        {!n.is_read && (
                          <span className="inline-block w-1.5 h-1.5 rounded-full bg-royal mr-1.5 align-middle" />
                        )}
                        {n.title}
                      </p>
                      <p className="text-[11px] text-gray-500 line-clamp-1 mt-0.5">{n.message}</p>
                    </div>
                    {!n.is_read && (
                      <button
                        type="button"
                        onClick={() => markAsRead(n.id)}
                        className="text-[11px] font-semibold text-royal hover:text-royal-dark shrink-0"
                      >
                        Read
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Actionable Table: Pending Plan Requests & Expiring Soon Memberships */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-obsidian">
              Pending Plan Requests &amp; Expiring Soon Memberships
            </h2>
            <p className="text-xs text-gray-500">
              Approve pending requests or process date-stacked renewals directly from this table.
            </p>
          </div>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('members')}
              className="text-xs font-semibold text-royal hover:text-royal-dark"
            >
              Open Full Members Directory →
            </button>
          )}
        </div>

        {loading ? (
          <SkeletonTable rows={3} columns={5} />
        ) : actionItems.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-xl p-10 text-center">
            <div className="w-10 h-10 mx-auto mb-2.5 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <SvgIcon name="check-circle" size={20} />
            </div>
            <p className="text-sm font-bold text-obsidian">No pending requests or urgent expirations</p>
            <p className="text-xs text-gray-500 mt-1">
              All active members are in good standing.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-gray-200 rounded-xl overflow-visible">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold uppercase tracking-wider text-gunmetal">
                    <th className="px-5 py-3.5">Name</th>
                    <th className="px-5 py-3.5">Plan</th>
                    <th className="px-5 py-3.5">Amount</th>
                    <th className="px-5 py-3.5">Validity / Action</th>
                    <th className="px-5 py-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {actionItems.map((item) => {
                    const isPending = item.status_code === 'PENDING';
                    const shapedMember = {
                      id: item.member_id,
                      member_code: item.member_code,
                      qr_token: item.qr_token,
                      full_name: item.full_name,
                      pending_request: isPending
                        ? {
                            id: item.subscription_id,
                            plan_name_snapshot: item.plan_name_snapshot,
                            duration_days_snapshot: item.duration_days_snapshot,
                            plan_price_at_purchase: item.plan_price_at_purchase,
                          }
                        : null,
                      current_subscription: !isPending
                        ? {
                            id: item.subscription_id,
                            status_code: 'ACTIVE',
                            end_date: item.end_date,
                          }
                        : null,
                    };

                    return (
                      <tr key={item.subscription_id} className="hover:bg-gray-50/80 transition-colors">
                        <td className="px-5 py-3.5">
                          <div className="flex items-start justify-between gap-2 min-w-[210px]">
                            <div className="min-w-0">
                              <p className="font-semibold text-obsidian truncate">
                                {item.full_name}
                              </p>
                              <p className="text-[11px] font-mono-num text-gray-500">
                                {item.member_code}
                              </p>
                            </div>
                            <KebabMenu
                              label={`Actions for ${item.full_name}`}
                              items={[
                                {
                                  key: 'approve',
                                  label: 'Approve Pending Request',
                                  icon: 'check-circle',
                                  accent: true,
                                  hidden: !isPending,
                                  onClick: () => setApproveMember(shapedMember),
                                },
                                {
                                  key: 'renew',
                                  label: 'Renew Membership Plan',
                                  icon: 'plans',
                                  hidden: isPending,
                                  onClick: () => setRenewMember(shapedMember),
                                },
                                {
                                  key: 'pass',
                                  label: 'View Member QR Pass',
                                  icon: 'qr',
                                  onClick: () => setPassMember(shapedMember),
                                },
                                {
                                  key: 'profile',
                                  label: 'View Member Profile',
                                  icon: 'members',
                                  hidden: !onNavigate,
                                  onClick: () => onNavigate('members'),
                                },
                              ]}
                            />
                          </div>
                        </td>

                        <td className="px-5 py-3.5 text-xs font-semibold text-obsidian">
                          {item.plan_name_snapshot}
                        </td>

                        <td className="px-5 py-3.5 text-xs font-mono-num font-bold text-obsidian">
                          {formatPHP(item.plan_price_at_purchase)}
                        </td>

                        <td className="px-5 py-3.5 text-xs font-mono-num text-gray-600">
                          {isPending
                            ? 'Awaiting Front-Desk Approval'
                            : `Ends ${formatShortDate(item.end_date)} (${item.days_remaining}d left)`}
                        </td>

                        <td className="px-5 py-3.5">
                          <StatusBadge variant="pending" label={item.status_label} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <ApproveRequestModal
        open={Boolean(approveMember)}
        member={approveMember}
        onClose={() => setApproveMember(null)}
        onSuccess={loadDashboard}
      />

      <SubscriptionDrawer
        open={Boolean(renewMember)}
        member={renewMember}
        activePlans={activePlans}
        onClose={() => setRenewMember(null)}
        onSuccess={loadDashboard}
      />

      <MemberPassModal
        open={Boolean(passMember)}
        member={passMember}
        onClose={() => setPassMember(null)}
      />
    </div>
  );
}
