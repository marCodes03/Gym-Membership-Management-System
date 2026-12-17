import React, { useCallback, useEffect, useState } from 'react';
import SvgIcon from '../../components/common/SvgIcon';
import StatusBadge from '../../components/common/StatusBadge';
import QrCameraScanner from '../../components/common/QrCameraScanner';
import QrCodeSvg from '../../components/common/QrCodeSvg';
import MobileKebabActionSheet from '../../components/common/MobileKebabActionSheet';
import { SkeletonCard } from '../../components/common/Skeleton';
import MobileMemberSheet from '../../components/sheets/MobileMemberSheet';
import {
  MobileCancelSubscriptionSheet,
  MobileFreezeSheet,
  MobilePlanSheet,
  MobileStaffSheet,
  MobileSubscriptionSheet,
} from '../../components/sheets/MobileBackofficeSheets';
import { dashboardService, settingsService } from '../../services/executive.service';
import { memberService, subscriptionService } from '../../services/member.service';
import { planService } from '../../services/plan.service';
import { staffService } from '../../services/staff.service';
import { attendanceService } from '../../services/attendance.service';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { formatPHP } from '../../utils/validators';
import {
  formatManilaDateTime,
  getAttendanceBannerTone,
  getAttendanceStatusVariant,
} from '../../utils/formatters';

export default function MobileBackofficeTabs({ activeTab, onNavigate }) {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const isOwnerOrAdmin = ['ADMIN', 'OWNER'].includes(user?.role_code);
  const isAdmin = user?.role_code === 'ADMIN';

  const [dash, setDash] = useState(null);
  const [members, setMembers] = useState([]);
  const [plans, setPlans] = useState([]);
  const [attLogs, setAttLogs] = useState([]);
  const [venueQr, setVenueQr] = useState(null);
  const [profile, setProfile] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [staffAccounts, setStaffAccounts] = useState([]);
  const [staffRoles, setStaffRoles] = useState([]);
  const [refData, setRefData] = useState({ freeze_reasons: [], genders: [] });
  const [loading, setLoading] = useState(true);

  const [memberSearch, setMemberSearch] = useState('');
  const debouncedMemberSearch = useDebounce(memberSearch, 200);
  const [scanBanner, setScanBanner] = useState(null);
  const [scanning, setScanning] = useState(false);

  // Slide-up sheets
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [subMember, setSubMember] = useState(null);
  const [freezeMember, setFreezeMember] = useState(null);
  const [cancelMember, setCancelMember] = useState(null);
  const [planSheet, setPlanSheet] = useState({ open: false, mode: 'create', plan: null });
  const [staffSheetOpen, setStaffSheetOpen] = useState(false);

  const loadActiveTab = useCallback(async () => {
    setLoading(true);
    try {
      if (activeTab === 'dashboard' && isOwnerOrAdmin) {
        const res = await dashboardService.getSummary('today');
        setDash(res.data);
      } else if (activeTab === 'members') {
        const [memRes, plRes, refRes] = await Promise.all([
          memberService.list({ search: debouncedMemberSearch.trim() || undefined, limit: 25 }),
          planService.list({ status: 'ACTIVE' }),
          subscriptionService.getReferenceData(),
        ]);
        setMembers(memRes.data.members || []);
        setPlans(plRes.data.plans || []);
        setRefData(refRes.data || { freeze_reasons: [], genders: [] });
      } else if (activeTab === 'attendance') {
        const [logRes, vRes, plRes] = await Promise.all([
          attendanceService.listLogs({ period: 'today', limit: 20 }),
          attendanceService.getVenueQr(),
          planService.list({ status: 'ACTIVE' }),
        ]);
        setAttLogs(logRes.data.logs || []);
        setVenueQr(vRes.data.venue);
        setPlans(plRes.data.plans || []);
      } else if (activeTab === 'plans') {
        const res = await planService.list();
        setPlans(res.data.plans || []);
      } else if (activeTab === 'more') {
        const calls = [];
        if (isOwnerOrAdmin) {
          calls.push(settingsService.getProfile());
          calls.push(staffService.list());
          calls.push(staffService.listRoles());
        }
        if (isAdmin) calls.push(settingsService.listAuditLogs({ page: 1, limit: 10 }));
        const results = await Promise.all(calls);
        if (isOwnerOrAdmin) {
          if (results[0]) setProfile(results[0].data.profile);
          if (results[1]) setStaffAccounts(results[1].data.accounts || []);
          if (results[2]) setStaffRoles(results[2].data.roles || []);
        }
        if (isAdmin && results[3]) setAuditLogs(results[3].data.audit_logs || []);
      }
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [activeTab, isOwnerOrAdmin, isAdmin, debouncedMemberSearch, showToast]);

  useEffect(() => {
    loadActiveTab();
  }, [loadActiveTab]);

  const runSafeAction = async (fn, successMsg) => {
    try {
      await fn();
      if (successMsg) showToast('success', successMsg);
      loadActiveTab();
    } catch (err) {
      showToast('error', err.message);
    }
  };

  const handleScanMember = async (code) => {
    setScanning(true);
    try {
      const res = await attendanceService.scanMember({
        qr_or_code: code,
        scan_mode_code: 'STAFF_SCANNED_MEMBER',
      });
      setScanBanner(res.data);
      loadActiveTab();
    } catch (err) {
      setScanBanner({
        status_code: 'ERROR',
        status_description: 'Lookup Failed',
        message: err.message,
      });
    } finally {
      setScanning(false);
    }
  };

  const openScannerRemediation = async (memberCode, actionType) => {
    try {
      const res = await memberService.list({ search: memberCode, limit: 5 });
      const found = (res.data.members || []).find((m) => m.member_code === memberCode);
      if (!found) return;
      if (actionType === 'approve' && found.pending_request) {
        await runSafeAction(
          () => subscriptionService.approve(found.pending_request.id),
          `${found.full_name}'s plan is now Active.`
        );
      } else if (actionType === 'unfreeze' && found.current_subscription) {
        await runSafeAction(
          () => subscriptionService.unfreeze(found.current_subscription.id),
          `${found.full_name}'s membership unfrozen.`
        );
      } else {
        setSubMember(found);
      }
    } catch (err) {
      showToast('error', err.message);
    }
  };

  /* 1. Mobile Dashboard Tab (ADMIN & OWNER) */
  if (activeTab === 'dashboard' && isOwnerOrAdmin) {
    if (loading && !dash) {
      return (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      );
    }
    const kpis = dash?.kpis || {};
    const peakHours = dash?.peak_hours || [];
    const maxHourly = Math.max(1, ...peakHours.map((h) => h.checkins));
    const actionItems = dash?.action_items || [];

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-white border border-gray-200 rounded-xl p-4">
            <p className="text-[11px] font-semibold text-gray-500">Active Members</p>
            <p className="text-2xl font-bold font-mono-num text-emerald-700 mt-1">
              {kpis.active_memberships ?? 0}
            </p>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-4">
            <p className="text-[11px] font-semibold text-gray-500">Pending Requests</p>
            <p className="text-2xl font-bold font-mono-num text-amber-700 mt-1">
              {kpis.pending_requests ?? 0}
            </p>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-4">
            <p className="text-[11px] font-semibold text-gray-500">Today&rsquo;s QR Check-Ins</p>
            <p className="text-2xl font-bold font-mono-num text-royal mt-1">
              {kpis.total_checkins ?? 0}
            </p>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-4">
            <p className="text-[11px] font-semibold text-gray-500">Expiring / Frozen</p>
            <p className="text-2xl font-bold font-mono-num text-obsidian mt-1">
              {(kpis.expiring_soon_count ?? 0) + (kpis.frozen_count ?? 0)}
            </p>
          </div>
        </div>

        {/* Peak Check-In Hours Bar Chart (US-MOB-05) */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-gunmetal">
            Peak Check-In Hours (6 AM – 10 PM)
          </h2>
          <div className="h-28 flex items-end gap-1 pt-2">
            {peakHours.map((b) => {
              const pct = b.checkins > 0 ? Math.max(15, Math.round((b.checkins / maxHourly) * 100)) : 5;
              return (
                <div key={b.hour_24} className="flex-1 h-full flex flex-col items-center justify-end gap-1">
                  <div
                    className={`w-full rounded-t ${b.checkins > 0 ? 'bg-royal' : 'bg-gray-200'}`}
                    style={{ height: `${pct}%` }}
                  />
                  <span className="text-[8px] font-mono-num text-gray-500">
                    {b.hour_24 % 4 === 0 ? b.label.replace(' ', '') : ''}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Required Cards (US-MOB-05) */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-gunmetal">
              Action Required
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('members')}
              className="text-xs font-semibold text-royal"
            >
              View All →
            </button>
          </div>
          {actionItems.length === 0 ? (
            <p className="text-xs text-gray-500">No pending requests or urgent expirations.</p>
          ) : (
            actionItems.slice(0, 4).map((item) => (
              <div
                key={item.subscription_id}
                className="p-3 rounded-lg bg-gray-50 border border-gray-200 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-obsidian truncate">{item.full_name}</p>
                  <p className="text-[11px] font-mono-num text-gray-500">
                    {item.plan_name_snapshot} • {item.status_label}
                  </p>
                </div>
                <StatusBadge variant="pending" label={item.status_label} />
              </div>
            ))
          )}
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-gunmetal">
              Plan Distribution
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('plans')}
              className="text-xs font-semibold text-royal"
            >
              Manage Plans →
            </button>
          </div>
          {(dash?.plan_distribution || []).map((p) => (
            <div key={p.id} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-obsidian">{p.name}</span>
                <span className="font-mono-num text-gray-600">{p.active_count}</span>
              </div>
              <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-royal rounded-full" style={{ width: `${p.percentage}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  /* 2. Mobile Members Tab (with Trailing ⋮ IonActionSheet & 2-Step Add Member Sheet) */
  if (activeTab === 'members') {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={memberSearch}
            onChange={(e) => setMemberSearch(e.target.value)}
            placeholder="Search member name, ID, phone..."
            className="flex-1 min-h-[44px] px-3.5 text-sm bg-white border border-gray-300 rounded-xl"
          />
          <button
            type="button"
            onClick={() => setAddMemberOpen(true)}
            className="min-h-[44px] px-3.5 rounded-xl text-xs font-semibold text-white btn-tactile-royal inline-flex items-center gap-1.5 shrink-0"
          >
            <SvgIcon name="plus" size={16} />
            <span>Add</span>
          </button>
        </div>

        {loading ? (
          <SkeletonCard />
        ) : (
          <div className="space-y-3">
            {members.map((mem) => {
              const sub = mem.current_subscription;
              const isActive = sub && ['ACTIVE', 'EXPIRING_SOON'].includes(sub.display_status?.code);
              const isFrozen = sub?.display_status?.code === 'FROZEN';

              return (
                <div
                  key={mem.id}
                  className="bg-white border border-gray-200 rounded-xl p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-obsidian truncate">{mem.full_name}</p>
                      <p className="text-[11px] font-mono-num text-gray-500">
                        {mem.member_code} • {mem.phone}
                      </p>
                    </div>
                    <MobileKebabActionSheet
                      header={mem.full_name}
                      label={`Actions for ${mem.full_name}`}
                      items={[
                        {
                          label: 'Approve Pending Request',
                          accent: true,
                          hidden: !mem.pending_request,
                          onClick: () =>
                            runSafeAction(
                              () => subscriptionService.approve(mem.pending_request.id),
                              `${mem.full_name}'s plan is now Active.`
                            ),
                        },
                        {
                          label: 'Enroll / Renew Plan',
                          onClick: () => setSubMember(mem),
                        },
                        {
                          label: 'Freeze Membership',
                          hidden: !isActive,
                          onClick: () => setFreezeMember(mem),
                        },
                        {
                          label: 'Unfreeze Membership',
                          hidden: !isFrozen,
                          onClick: () =>
                            runSafeAction(
                              () => subscriptionService.unfreeze(sub.id),
                              `${mem.full_name}'s membership unfrozen.`
                            ),
                        },
                        {
                          label: 'Cancel Membership',
                          danger: true,
                          hidden: !isOwnerOrAdmin || (!isActive && !isFrozen),
                          onClick: () => setCancelMember(mem),
                        },
                      ]}
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                    <span className="text-xs text-gray-600">
                      {mem.pending_request
                        ? `Requested: ${mem.pending_request.plan_name_snapshot}`
                        : sub?.plan_name_snapshot || 'No Active Plan'}
                    </span>
                    <StatusBadge
                      variant={mem.display_status?.variant || 'inactive'}
                      label={mem.display_status?.label || 'No Plan'}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <MobileMemberSheet
          open={addMemberOpen}
          activePlans={plans}
          genders={refData.genders}
          onClose={() => setAddMemberOpen(false)}
          onSuccess={loadActiveTab}
        />

        <MobileSubscriptionSheet
          open={Boolean(subMember)}
          member={subMember}
          activePlans={plans}
          onClose={() => setSubMember(null)}
          onSuccess={loadActiveTab}
        />

        <MobileFreezeSheet
          open={Boolean(freezeMember)}
          member={freezeMember}
          freezeReasons={refData.freeze_reasons}
          onClose={() => setFreezeMember(null)}
          onSuccess={loadActiveTab}
        />

        <MobileCancelSubscriptionSheet
          open={Boolean(cancelMember)}
          member={cancelMember}
          onClose={() => setCancelMember(null)}
          onSuccess={loadActiveTab}
        />
      </div>
    );
  }

  /* 3. Mobile QR Scanner Tab (Direction 1 + Remediation + Ledger Kebab + Venue QR Rotate) */
  if (activeTab === 'attendance') {
    if (loading && !venueQr) return <SkeletonCard />;

    return (
      <div className="space-y-4">
        {scanBanner && (
          <div className={`p-3.5 rounded-xl border text-xs space-y-2 ${getAttendanceBannerTone(scanBanner)}`}>
            <div>
              <p className="font-bold text-sm">{scanBanner.status_description}</p>
              <p className="mt-0.5">{scanBanner.message}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {scanBanner.status_code === 'DENIED_FROZEN' && scanBanner.member?.member_code && (
                <button
                  type="button"
                  onClick={() => openScannerRemediation(scanBanner.member.member_code, 'unfreeze')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white btn-tactile-royal"
                >
                  Unfreeze Membership
                </button>
              )}
              {scanBanner.status_code === 'DENIED_PENDING' && scanBanner.member?.member_code && (
                <button
                  type="button"
                  onClick={() => openScannerRemediation(scanBanner.member.member_code, 'approve')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white btn-tactile-royal"
                >
                  Approve Pending Request
                </button>
              )}
              {(scanBanner.status_code === 'DENIED_EXPIRED' ||
                scanBanner.status_code === 'DENIED_NO_PLAN') &&
                scanBanner.member?.member_code && (
                  <button
                    type="button"
                    onClick={() => openScannerRemediation(scanBanner.member.member_code, 'renew')}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white btn-tactile-royal"
                  >
                    Renew Plan
                  </button>
                )}
            </div>
          </div>
        )}

        <div className="bg-white border border-gray-200 rounded-2xl p-4 space-y-3">
          <h2 className="text-sm font-bold text-obsidian">Scan Arriving Member QR</h2>
          <QrCameraScanner
            mode="SCAN_MEMBER"
            disabled={scanning}
            onDetected={handleScanMember}
          />
        </div>

        {venueQr && (
          <div className="bg-white border border-gray-200 rounded-xl p-4 flex items-center justify-between gap-3">
            <div className="space-y-1.5 min-w-0">
              <p className="text-xs font-bold text-obsidian">Active Static Venue QR</p>
              <p className="text-[11px] font-mono-num text-gray-500 break-all">
                {venueQr.venue_qr_token}
              </p>
              {isOwnerOrAdmin && (
                <button
                  type="button"
                  onClick={() =>
                    runSafeAction(
                      () => attendanceService.regenerateVenueQr(),
                      'New Gym Venue QR code generated!'
                    )
                  }
                  className="px-2.5 py-1 rounded-md text-[11px] font-semibold border border-red-200 text-red-700"
                >
                  Regenerate Venue QR
                </button>
              )}
            </div>
            <QrCodeSvg value={venueQr.venue_qr_token} size={68} title="Venue QR" />
          </div>
        )}

        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gunmetal">
            Today&rsquo;s Attendance Ledger
          </h3>
          {attLogs.length === 0 ? (
            <p className="text-xs text-gray-500">No scans recorded today.</p>
          ) : (
            <div className="divide-y divide-gray-100">
              {attLogs.map((row) => (
                <div key={row.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-obsidian truncate">{row.member_full_name}</p>
                    <p className="text-[11px] font-mono-num text-gray-500">
                      {formatManilaDateTime(row.checked_in_at, { timeStyle: 'short' })}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <StatusBadge
                      variant={getAttendanceStatusVariant(row.status_code)}
                      label={row.status_description}
                    />
                    <MobileKebabActionSheet
                      header={row.member_full_name}
                      items={[
                        {
                          label: 'Open Members Directory',
                          onClick: () => onNavigate('members'),
                        },
                        {
                          label: 'Renew Plan',
                          hidden: !['DENIED_EXPIRED', 'DENIED_NO_PLAN'].includes(row.status_code),
                          onClick: () => openScannerRemediation(row.member_code, 'renew'),
                        },
                      ]}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <MobileSubscriptionSheet
          open={Boolean(subMember)}
          member={subMember}
          activePlans={plans}
          onClose={() => setSubMember(null)}
          onSuccess={loadActiveTab}
        />
      </div>
    );
  }

  /* 4. Mobile Membership Plans Tab */
  if (activeTab === 'plans') {
    if (loading && plans.length === 0) return <SkeletonCard />;

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-obsidian">Membership Plans</h2>
          {isOwnerOrAdmin && (
            <button
              type="button"
              onClick={() => setPlanSheet({ open: true, mode: 'create', plan: null })}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold text-white btn-tactile-royal inline-flex items-center gap-1"
            >
              <SvgIcon name="plus" size={15} />
              <span>Add Plan</span>
            </button>
          )}
        </div>

        <div className="space-y-3">
          {plans.map((plan) => (
            <div key={plan.id} className="bg-white border border-gray-200 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-obsidian">{plan.name}</p>
                  <p className="text-xs font-mono-num text-gray-500">
                    {plan.duration_days} {plan.duration_days === 1 ? 'Day' : 'Days'} •{' '}
                    {formatPHP(plan.price)}
                  </p>
                </div>
                {isOwnerOrAdmin && (
                  <MobileKebabActionSheet
                    header={plan.name}
                    items={[
                      {
                        label: 'Edit Plan',
                        onClick: () => setPlanSheet({ open: true, mode: 'edit', plan }),
                      },
                      {
                        label: 'Duplicate Plan',
                        onClick: () => setPlanSheet({ open: true, mode: 'duplicate', plan }),
                      },
                      {
                        label: plan.is_active ? 'Deactivate Plan' : 'Activate Plan',
                        danger: plan.is_active,
                        onClick: () =>
                          runSafeAction(
                            () => planService.toggleStatus(plan.id, !plan.is_active),
                            `'${plan.name}' status updated.`
                          ),
                      },
                    ]}
                  />
                )}
              </div>
              <StatusBadge variant={plan.is_active ? 'active' : 'inactive'} />
            </div>
          ))}
        </div>

        <MobilePlanSheet
          open={planSheet.open}
          mode={planSheet.mode}
          plan={planSheet.plan}
          onClose={() => setPlanSheet({ open: false, mode: 'create', plan: null })}
          onSuccess={loadActiveTab}
        />
      </div>
    );
  }

  /* 5. Mobile More / Settings / Staff Management Tab (Zero SMTP Exposure per UD-024) */
  if (loading && isOwnerOrAdmin && !profile) return <SkeletonCard />;

  return (
    <div className="space-y-4">
      <div className="bg-white border border-gray-200 rounded-xl p-4">
        <p className="text-sm font-bold text-obsidian">{user?.full_name}</p>
        <p className="text-xs text-gray-500">{user?.role_description}</p>
      </div>

      {isOwnerOrAdmin && (
        <button
          type="button"
          onClick={() => onNavigate('plans')}
          className="w-full p-4 bg-white border border-gray-200 rounded-xl flex items-center justify-between text-sm font-semibold text-obsidian"
        >
          <span>Membership Plans Catalog</span>
          <SvgIcon name="chevron-right" size={16} />
        </button>
      )}

      {/* Mobile Staff Management (ADMIN & OWNER) */}
      {isOwnerOrAdmin && (
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gunmetal">
              Staff Management ({staffAccounts.length})
            </p>
            <button
              type="button"
              onClick={() => setStaffSheetOpen(true)}
              className="px-2.5 py-1 rounded-md text-xs font-semibold text-white btn-tactile-royal"
            >
              + Add Account
            </button>
          </div>
          <div className="divide-y divide-gray-100">
            {staffAccounts.slice(0, 6).map((acc) => (
              <div key={acc.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-obsidian truncate">{acc.full_name}</p>
                  <p className="text-[11px] text-gray-500">{acc.role_description}</p>
                </div>
                <StatusBadge variant={acc.is_active ? 'active' : 'inactive'} />
              </div>
            ))}
          </div>
        </div>
      )}

      {isOwnerOrAdmin && profile && (
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2 text-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gunmetal">
            Gym Profile &amp; Venue QR
          </p>
          <p className="font-bold text-obsidian">{profile.gym_name}</p>
          <p className="text-gray-600">{profile.address}</p>
          <p className="font-mono-num text-gray-600">{profile.contact_phone}</p>
          <p className="font-mono-num text-royal font-semibold pt-1">
            Token: {profile.venue_qr_token}
          </p>
        </div>
      )}

      {isAdmin && (
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gunmetal">
            System Audit Logs (Administrator Only)
          </p>
          <div className="divide-y divide-gray-100">
            {auditLogs.slice(0, 6).map((log) => (
              <div key={log.id} className="py-2 text-xs">
                <p className="font-semibold text-obsidian">{log.action_summary}</p>
                <p className="text-[11px] text-gray-500">
                  {log.actor_name_snapshot} • {formatManilaDateTime(log.created_at, { timeStyle: 'short' })}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => logout(true)}
        className="w-full min-h-[48px] rounded-xl text-xs font-semibold border border-red-200 bg-white text-red-700"
      >
        Sign Out
      </button>

      <MobileStaffSheet
        open={staffSheetOpen}
        availableRoles={staffRoles}
        onClose={() => setStaffSheetOpen(false)}
        onSuccess={loadActiveTab}
      />
    </div>
  );
}
