import React, { useCallback, useEffect, useState } from 'react';
import { useToast } from '../context/ToastContext';
import SvgIcon from '../components/common/SvgIcon';
import StatusBadge from '../components/common/StatusBadge';
import { SkeletonCard } from '../components/common/Skeleton';
import {
  EditMyProfileModal,
  RequestPlanModal,
} from '../components/modals/MemberPortalModals';
import {
  MemberPassModal,
  MemberQrScannerModal,
} from '../components/modals/QrAttendanceModals';
import { memberPortalService, subscriptionService } from '../services/member.service';
import { attendanceService } from '../services/attendance.service';
import { formatShortDate } from '../utils/subscriptionMath';
import { formatPHP } from '../utils/validators';

export default function MemberPortalPage() {
  const { showToast } = useToast();
  const [overview, setOverview] = useState(null);
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [genders, setGenders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [requestPlan, setRequestPlan] = useState(null);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [passModalOpen, setPassModalOpen] = useState(false);
  const [scannerModalOpen, setScannerModalOpen] = useState(false);
  const [cancellingReq, setCancellingReq] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, refRes, attRes] = await Promise.all([
        memberPortalService.getOverview(),
        subscriptionService.getReferenceData(),
        attendanceService.getMyHistory({ page: 1, limit: 15 }),
      ]);
      setOverview(ovRes.data);
      setGenders(refRes.data?.genders || []);
      setAttendanceHistory(attRes.data?.logs || []);
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleCancelRequest = async (reqId) => {
    setCancellingReq(true);
    try {
      await memberPortalService.cancelRequest(reqId);
      showToast('info', 'Your pending plan request has been cancelled.');
      loadOverview();
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setCancellingReq(false);
    }
  };

  if (loading && !overview) {
    return (
      <div className="space-y-6">
        <SkeletonCard />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    );
  }

  const member = overview?.member;
  const currentSub = overview?.current_subscription;
  const pendingReq = overview?.pending_request;
  const displayStatus = overview?.display_status;
  const activePlans = overview?.active_plans || [];
  const history = overview?.subscription_history || [];

  const isCurrentlyActive =
    currentSub && ['ACTIVE', 'EXPIRING_SOON'].includes(currentSub.display_status?.code);

  const progressPct =
    isCurrentlyActive && currentSub.duration_days_snapshot > 0
      ? Math.min(
          100,
          Math.max(
            4,
            Math.round(
              (currentSub.display_status.daysRemaining / currentSub.duration_days_snapshot) * 100
            )
          )
        )
      : 0;

  return (
    <div className="space-y-6">
      {/* Pending Approval Banner (US-MEM-05 / AC-05.2) */}
      {pendingReq && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-amber-900">
              Pending Front-Desk Approval: {pendingReq.plan_name_snapshot} (
              {formatPHP(pendingReq.plan_price_at_purchase)})
            </p>
            <p className="text-xs text-amber-800 mt-0.5">
              Present your Member ID at the Mad Max Gym front desk to settle payment and activate this plan.
            </p>
          </div>
          <button
            type="button"
            disabled={cancellingReq}
            onClick={() => handleCancelRequest(pendingReq.id)}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-amber-300 bg-white text-amber-900 hover:bg-amber-100 shrink-0 disabled:opacity-60"
          >
            {cancellingReq ? 'Cancelling...' : 'Cancel Request'}
          </button>
        </div>
      )}

      {/* Member Status & Countdown Hero Card */}
      <div className="bg-obsidian text-white rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5">
          <div>
            <div className="flex flex-wrap items-center gap-2.5 mb-2">
              <StatusBadge
                variant={displayStatus?.variant || 'inactive'}
                label={displayStatus?.label || 'No Active Plan'}
              />
              <span className="text-xs font-mono-num text-blue-300 font-semibold">
                {member?.member_code}
              </span>
            </div>
            <h1 className="text-2xl font-bold">{member?.full_name}</h1>
            <p className="text-xs text-gray-300 mt-1">
              {member?.email} • {member?.phone}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setEditProfileOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/15 text-white transition-colors"
            >
              <SvgIcon name="edit" size={14} />
              <span>Edit My Profile</span>
            </button>
            <button
              type="button"
              onClick={() => setPassModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white btn-tactile-royal"
            >
              <SvgIcon name="qr" size={14} />
              <span>Show My Member QR</span>
            </button>
            <button
              type="button"
              onClick={() => setScannerModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/15 text-white transition-colors"
            >
              <SvgIcon name="attendance" size={14} />
              <span>Scan Gym Venue QR</span>
            </button>
          </div>
        </div>

        {/* Active Plan Countdown Bar */}
        {currentSub && currentSub.start_date ? (
          <div className="bg-white/5 border border-white/10 rounded-xl p-4 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-xs text-gray-300">Current Membership Plan</p>
                <p className="text-base font-bold text-white">{currentSub.plan_name_snapshot}</p>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-lg font-bold font-mono-num text-blue-300">
                  {currentSub.display_status.code === 'FROZEN'
                    ? `Frozen (${currentSub.display_status.daysRemaining} Days Saved)`
                    : `${currentSub.display_status.daysRemaining} ${
                        currentSub.display_status.daysRemaining === 1 ? 'Day' : 'Days'
                      } Remaining`}
                </p>
                <p className="text-xs font-mono-num text-gray-300">
                  {formatShortDate(currentSub.start_date)} → {formatShortDate(currentSub.end_date)}
                </p>
              </div>
            </div>

            {isCurrentlyActive && (
              <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-royal rounded-full transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white/5 border border-white/10 rounded-xl p-4 text-xs text-gray-300">
            You do not have an active membership plan yet. Choose any plan below to submit a quick request.
          </div>
        )}
      </div>

      {/* Active Membership Plans Catalog */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-obsidian">
              {isCurrentlyActive ? 'Early Renewal & Available Plans' : 'Available Membership Plans'}
            </h2>
            <p className="text-xs text-gray-500">
              All prices are 12% BIR VAT-inclusive. Early renewals stack automatically onto your current end date.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {activePlans.map((plan) => (
            <div
              key={plan.id}
              className="bg-white border border-gray-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-royal/40 transition-colors"
            >
              <div>
                <span className="inline-flex px-2.5 py-0.5 rounded-md bg-gray-100 text-obsidian font-mono-num text-xs font-semibold">
                  {plan.duration_days} {plan.duration_days === 1 ? 'Day' : 'Days'}
                </span>
                <h3 className="text-base font-bold text-obsidian mt-3">{plan.name}</h3>
                {plan.description && (
                  <p className="text-xs text-gray-600 mt-1.5 leading-relaxed">
                    {plan.description}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-gray-100 space-y-3">
                <div>
                  <p className="text-xl font-bold font-mono-num text-royal">
                    {formatPHP(plan.price)}
                  </p>
                  <p className="text-[11px] font-mono-num text-gray-500 mt-0.5">
                    {formatPHP(plan.vat_breakdown?.dailyRate)} / day • VAT-Inclusive
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setRequestPlan(plan)}
                  className="w-full py-2 px-3 rounded-lg text-xs font-semibold text-white btn-tactile-royal"
                >
                  {isCurrentlyActive ? 'Request Early Renewal' : 'Request This Plan'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Subscription History */}
      <section className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
        <h2 className="text-sm font-bold text-obsidian">My Subscription History</h2>
        {history.length === 0 ? (
          <p className="text-xs text-gray-500">No subscription history recorded yet.</p>
        ) : (
          <div className="divide-y divide-gray-100">
            {history.map((sub) => (
              <div
                key={sub.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-obsidian">
                      {sub.plan_name_snapshot}
                    </span>
                    <StatusBadge
                      variant={sub.display_status?.variant || 'inactive'}
                      label={sub.display_status?.label || sub.status_description}
                    />
                  </div>
                  <p className="text-xs font-mono-num text-gray-500 mt-0.5">
                    {sub.start_date
                      ? `${formatShortDate(sub.start_date)} → ${formatShortDate(sub.end_date)}`
                      : 'Pending Front-Desk Approval'}
                    {sub.frozen_days > 0 ? ` • ${sub.frozen_days} frozen days extended` : ''}
                  </p>
                </div>
                <p className="text-sm font-bold font-mono-num text-obsidian">
                  {formatPHP(sub.plan_price_at_purchase)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Personal Attendance History (US-ATT-05) */}
      <section className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-obsidian">My Recent Attendance</h2>
          <span className="text-xs font-mono-num text-gray-500">
            Total Visits: {member?.total_visits || 0}
          </span>
        </div>
        {attendanceHistory.length === 0 ? (
          <p className="text-xs text-gray-500">
            No gym check-ins recorded yet. Show your Member QR or scan the Gym Venue QR at the entrance.
          </p>
        ) : (
          <div className="divide-y divide-gray-100">
            {attendanceHistory.map((log) => (
              <div
                key={log.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <StatusBadge
                      variant={log.status_code === 'GRANTED' ? 'active' : 'expired'}
                      label={log.status_description}
                    />
                    <span className="text-xs text-gray-500">{log.scan_mode_description}</span>
                  </div>
                  <p className="text-xs text-gray-600 mt-1">
                    {log.status_code === 'GRANTED'
                      ? `${log.plan_name_snapshot} • ${log.days_remaining_snapshot} days left at check-in`
                      : log.denial_reason}
                  </p>
                </div>
                <p className="text-xs font-mono-num text-gray-500 shrink-0">
                  {new Date(log.checked_in_at).toLocaleString('en-PH', {
                    timeZone: 'Asia/Manila',
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <RequestPlanModal
        open={Boolean(requestPlan)}
        plan={requestPlan}
        currentSubscription={currentSub}
        isRenewal={Boolean(isCurrentlyActive)}
        onClose={() => setRequestPlan(null)}
        onSuccess={loadOverview}
      />

      <EditMyProfileModal
        open={editProfileOpen}
        member={member}
        genders={genders}
        onClose={() => setEditProfileOpen(false)}
        onSuccess={loadOverview}
      />

      <MemberPassModal
        open={passModalOpen}
        member={member}
        statusBadge={displayStatus}
        onClose={() => setPassModalOpen(false)}
      />

      <MemberQrScannerModal
        open={scannerModalOpen}
        onClose={() => setScannerModalOpen(false)}
        onCheckedIn={loadOverview}
      />
    </div>
  );
}
