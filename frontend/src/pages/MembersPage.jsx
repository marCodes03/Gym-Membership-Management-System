import React, { useCallback, useEffect, useState } from 'react';
import SvgIcon from '../components/common/SvgIcon';
import KebabMenu from '../components/common/KebabMenu';
import StatusBadge from '../components/common/StatusBadge';
import { SkeletonCard, SkeletonTable } from '../components/common/Skeleton';
import MemberDrawer from '../components/drawers/MemberDrawer';
import SubscriptionDrawer from '../components/drawers/SubscriptionDrawer';
import {
  ApproveRequestModal,
  CancelSubscriptionModal,
  FreezeModal,
  MemberHistoryModal,
  UnfreezeModal,
} from '../components/modals/SubscriptionActionModals';
import { memberService, subscriptionService } from '../services/member.service';
import { planService } from '../services/plan.service';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { formatShortDate } from '../utils/subscriptionMath';

const STATUS_FILTERS = [
  { key: 'ALL', label: 'All Members' },
  { key: 'PENDING', label: 'Pending Approval' },
  { key: 'ACTIVE', label: 'Active' },
  { key: 'EXPIRING_SOON', label: 'Expiring Soon' },
  { key: 'FROZEN', label: 'Frozen' },
  { key: 'EXPIRED', label: 'Expired' },
  { key: 'NO_PLAN', label: 'No Plan' },
];

export default function MembersPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canCancelSubscription = user?.role_code === 'ADMIN' || user?.role_code === 'OWNER';

  const [members, setMembers] = useState([]);
  const [summary, setSummary] = useState({
    total_members: 0,
    active_memberships: 0,
    pending_requests: 0,
    expiring_soon: 0,
  });
  const [activePlans, setActivePlans] = useState([]);
  const [referenceData, setReferenceData] = useState({ freeze_reasons: [], genders: [] });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 180);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 1,
    hasMore: false,
  });

  const [memberDrawerOpen, setMemberDrawerOpen] = useState(false);
  const [memberDrawerMode, setMemberDrawerMode] = useState('create');
  const [selectedMember, setSelectedMember] = useState(null);

  const [subDrawerMember, setSubDrawerMember] = useState(null);
  const [approveMember, setApproveMember] = useState(null);
  const [freezeMember, setFreezeMember] = useState(null);
  const [unfreezeMember, setUnfreezeMember] = useState(null);
  const [cancelMember, setCancelMember] = useState(null);
  const [historyMember, setHistoryMember] = useState(null);

  useEffect(() => {
    Promise.all([
      planService.list({ status: 'ACTIVE' }),
      subscriptionService.getReferenceData(),
    ])
      .then(([plansRes, refRes]) => {
        setActivePlans(plansRes.data.plans || []);
        setReferenceData(refRes.data || { freeze_reasons: [], genders: [] });
      })
      .catch((err) => showToast('error', err.message));
  }, [showToast]);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await memberService.list({
        search: debouncedSearch.trim() || undefined,
        status: statusFilter,
        page,
        limit: 25,
      });
      setMembers(res.data.members || []);
      if (res.data.summary) setSummary(res.data.summary);
      if (res.pagination) setPagination(res.pagination);
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, page, showToast]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  const buildKebabItems = (mem) => {
    const sub = mem.current_subscription;
    const isActive = sub && ['ACTIVE', 'EXPIRING_SOON'].includes(sub.display_status?.code);
    const isFrozen = sub?.display_status?.code === 'FROZEN';
    const items = [];

    if (mem.pending_request) {
      items.push({
        key: 'approve',
        label: 'Approve Pending Request',
        icon: 'check-circle',
        accent: true,
        onClick: () => setApproveMember(mem),
      });
    }

    items.push(
      {
        key: 'enroll',
        label: 'Enroll / Renew Plan',
        icon: 'plans',
        onClick: () => setSubDrawerMember(mem),
      },
      {
        key: 'history',
        label: 'View Subscription History',
        icon: 'history',
        onClick: () => setHistoryMember(mem),
      },
      {
        key: 'edit',
        label: 'Edit Member Details',
        icon: 'edit',
        onClick: () => {
          setMemberDrawerMode('edit');
          setSelectedMember(mem);
          setMemberDrawerOpen(true);
        },
      }
    );

    if (isActive) {
      items.push({
        key: 'freeze',
        label: 'Freeze Membership',
        icon: 'pause',
        onClick: () => setFreezeMember(mem),
      });
    }

    if (isFrozen) {
      items.push({
        key: 'unfreeze',
        label: 'Unfreeze Membership',
        icon: 'play',
        onClick: () => setUnfreezeMember(mem),
      });
    }

    if (canCancelSubscription && (isActive || isFrozen)) {
      items.push({
        key: 'cancel',
        label: 'Cancel Membership',
        icon: 'ban',
        danger: true,
        onClick: () => setCancelMember(mem),
      });
    }

    return items;
  };

  return (
    <div className="space-y-5">
      {/* 4-Card KPI Summary Strip */}
      {loading && members.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <p className="text-xs font-semibold text-gray-500">Total Members</p>
            <p className="text-2xl font-bold font-mono-num text-obsidian mt-1.5">
              {summary.total_members}
            </p>
            <p className="text-[11px] text-gray-500 mt-1">Registered gym profiles</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <p className="text-xs font-semibold text-gray-500">Active Memberships</p>
            <p className="text-2xl font-bold font-mono-num text-emerald-700 mt-1.5">
              {summary.active_memberships}
            </p>
            <p className="text-[11px] text-gray-500 mt-1">Cleared for QR check-in</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <p className="text-xs font-semibold text-gray-500">Pending Plan Requests</p>
            <p className="text-2xl font-bold font-mono-num text-amber-700 mt-1.5">
              {summary.pending_requests}
            </p>
            <p className="text-[11px] text-gray-500 mt-1">Awaiting front-desk approval</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <p className="text-xs font-semibold text-gray-500">Expiring Soon (≤ 3 Days)</p>
            <p className="text-2xl font-bold font-mono-num text-royal mt-1.5">
              {summary.expiring_soon}
            </p>
            <p className="text-[11px] text-gray-500 mt-1">Eligible for date-stacked renewal</p>
          </div>
        </div>
      )}

      {/* Search, Status Filter Pills & + Add Member CTA */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <SvgIcon
              name="search"
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, MEM-YYYY-XXXX, phone, or email..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-gray-50 border border-gray-300 rounded-lg outline-none focus:bg-white focus:border-royal focus:ring-2 focus:ring-royal/15"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setMemberDrawerMode('create');
              setSelectedMember(null);
              setMemberDrawerOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white btn-tactile-royal"
          >
            <SvgIcon name="plus" size={16} />
            <span>Add Member</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-obsidian text-white'
                    : 'bg-gray-100 text-gunmetal hover:bg-gray-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Members Table */}
      {loading ? (
        <SkeletonTable rows={5} columns={5} />
      ) : members.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-12 text-center">
          <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-gray-100 text-gray-500 flex items-center justify-center">
            <SvgIcon name="members" size={22} />
          </div>
          <h3 className="text-sm font-bold text-obsidian">No members match your search or filter.</h3>
          <p className="text-xs text-gray-500 mt-1">
            Try adjusting your filter or register a new walk-in member.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-visible">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold uppercase tracking-wider text-gunmetal">
                  <th className="px-5 py-3.5">Name</th>
                  <th className="px-5 py-3.5">Contact</th>
                  <th className="px-5 py-3.5">Current Plan</th>
                  <th className="px-5 py-3.5">Validity &amp; Days Left</th>
                  <th className="px-5 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {members.map((mem) => {
                  const sub = mem.current_subscription;
                  const pending = mem.pending_request;

                  return (
                    <tr key={mem.id} className="hover:bg-gray-50/80 transition-colors">
                      {/* First Column: Name + Trailing Kebab Menu (UD-015) */}
                      <td className="px-5 py-4 align-top">
                        <div className="flex items-start justify-between gap-3 min-w-[220px]">
                          <div className="min-w-0">
                            <p className="font-semibold text-obsidian truncate">{mem.full_name}</p>
                            <p className="text-[11px] font-mono-num text-gray-500 mt-0.5">
                              {mem.member_code || 'Unassigned'}
                            </p>
                          </div>
                          <KebabMenu
                            label={`Actions for ${mem.full_name}`}
                            items={buildKebabItems(mem)}
                          />
                        </div>
                      </td>

                      <td className="px-5 py-4 align-top">
                        <p className="text-xs font-mono-num font-semibold text-obsidian">
                          {mem.phone}
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {mem.has_portal_login
                            ? mem.email
                            : mem.email || 'Walk-In (No Portal Login)'}
                        </p>
                      </td>

                      <td className="px-5 py-4 align-top">
                        {pending ? (
                          <div>
                            <p className="text-xs font-bold text-amber-800">
                              Requested: {pending.plan_name_snapshot}
                            </p>
                            <p className="text-[11px] font-mono-num text-gray-500 mt-0.5">
                              {pending.duration_days_snapshot} Days
                            </p>
                          </div>
                        ) : sub ? (
                          <div>
                            <p className="text-xs font-semibold text-obsidian">
                              {sub.plan_name_snapshot}
                            </p>
                            <p className="text-[11px] font-mono-num text-gray-500 mt-0.5">
                              {sub.duration_days_snapshot}{' '}
                              {sub.duration_days_snapshot === 1 ? 'Day' : 'Days'}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-500">No Active Plan</span>
                        )}
                      </td>

                      <td className="px-5 py-4 align-top whitespace-nowrap">
                        {pending ? (
                          <span className="text-xs font-medium text-amber-800">
                            Awaiting Front-Desk Approval
                          </span>
                        ) : sub && sub.start_date ? (
                          <div>
                            <p className="text-xs font-mono-num text-obsidian">
                              {formatShortDate(sub.start_date)} → {formatShortDate(sub.end_date)}
                            </p>
                            <p className="text-[11px] font-mono-num text-gray-500 mt-0.5">
                              {sub.display_status.code === 'FROZEN'
                                ? `Frozen • ${sub.display_status.daysRemaining} Days Saved`
                                : sub.display_status.daysRemaining > 0
                                ? `${sub.display_status.daysRemaining} ${
                                    sub.display_status.daysRemaining === 1 ? 'Day' : 'Days'
                                  } Left`
                                : 'Ended'}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-500">—</span>
                        )}
                      </td>

                      <td className="px-5 py-4 align-top whitespace-nowrap">
                        <StatusBadge
                          variant={mem.display_status?.variant || 'inactive'}
                          label={mem.display_status?.label || 'No Plan'}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="px-5 py-3.5 border-t border-gray-200 bg-gray-50 flex items-center justify-between gap-4 text-xs">
              <span className="text-gray-600 font-mono-num">
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} members)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white font-semibold text-obsidian hover:bg-gray-100 disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={!pagination.hasMore}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white font-semibold text-obsidian hover:bg-gray-100 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Drawers & Modals */}
      <MemberDrawer
        open={memberDrawerOpen}
        mode={memberDrawerMode}
        member={selectedMember}
        activePlans={activePlans}
        genders={referenceData.genders}
        onClose={() => setMemberDrawerOpen(false)}
        onSuccess={loadMembers}
      />

      <SubscriptionDrawer
        open={Boolean(subDrawerMember)}
        member={subDrawerMember}
        activePlans={activePlans}
        onClose={() => setSubDrawerMember(null)}
        onSuccess={loadMembers}
      />

      <ApproveRequestModal
        open={Boolean(approveMember)}
        member={approveMember}
        onClose={() => setApproveMember(null)}
        onSuccess={loadMembers}
      />

      <FreezeModal
        open={Boolean(freezeMember)}
        member={freezeMember}
        freezeReasons={referenceData.freeze_reasons}
        onClose={() => setFreezeMember(null)}
        onSuccess={loadMembers}
      />

      <UnfreezeModal
        open={Boolean(unfreezeMember)}
        member={unfreezeMember}
        onClose={() => setUnfreezeMember(null)}
        onSuccess={loadMembers}
      />

      <CancelSubscriptionModal
        open={Boolean(cancelMember)}
        member={cancelMember}
        onClose={() => setCancelMember(null)}
        onSuccess={loadMembers}
      />

      <MemberHistoryModal
        open={Boolean(historyMember)}
        member={historyMember}
        onClose={() => setHistoryMember(null)}
      />
    </div>
  );
}
