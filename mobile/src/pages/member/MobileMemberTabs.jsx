import React, { useCallback, useEffect, useState } from 'react';
import QrCodeSvg from '../../components/common/QrCodeSvg';
import QrCameraScanner from '../../components/common/QrCameraScanner';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import MobileSheet from '../../components/common/MobileSheet';
import { SkeletonCard } from '../../components/common/Skeleton';
import { memberPortalService, subscriptionService } from '../../services/member.service';
import { attendanceService } from '../../services/attendance.service';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { calculateStackedValidity, formatShortDate } from '../../utils/subscriptionMath';
import { formatPHP, isValidPhPhone, validateStructuredName } from '../../utils/validators';
import {
  formatManilaDateTime,
  getAttendanceBannerTone,
  getAttendanceStatusVariant,
} from '../../utils/formatters';

export default function MobileMemberTabs({ activeTab }) {
  const { logout } = useAuth();
  const { showToast } = useToast();
  const [overview, setOverview] = useState(null);
  const [attLogs, setAttLogs] = useState([]);
  const [genders, setGenders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scanResult, setScanResult] = useState(null);
  const [scanError, setScanError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Plan confirmation modal & Edit Profile sheet
  const [confirmPlan, setConfirmPlan] = useState(null);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({
    first_name: '',
    middle_name: '',
    last_name: '',
    phone: '',
    gender_code: 'PREFER_NOT_TO_SAY',
    birth_date: '',
  });
  const [profileBaseline, setProfileBaseline] = useState(null);
  const [profileErrors, setProfileErrors] = useState({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, attRes, refRes] = await Promise.all([
        memberPortalService.getOverview(),
        attendanceService.getMyHistory({ page: 1, limit: 15 }),
        subscriptionService.getReferenceData(),
      ]);
      setOverview(ovRes.data);
      setAttLogs(attRes.data.logs || []);
      setGenders(refRes.data?.genders || []);
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openEditProfile = () => {
    const m = overview?.member;
    if (!m) return;
    const next = {
      first_name: m.first_name || '',
      middle_name: m.middle_name || '',
      last_name: m.last_name || '',
      phone: m.phone || '',
      gender_code: m.gender_code || 'PREFER_NOT_TO_SAY',
      birth_date: m.birth_date || '',
    };
    setProfileForm(next);
    setProfileBaseline(next);
    setProfileErrors({});
    setEditProfileOpen(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const errs = validateStructuredName(profileForm);
    if (!isValidPhPhone(profileForm.phone)) {
      errs.phone = 'Please enter a valid 11-digit mobile number.';
    }
    if (Object.keys(errs).length > 0) {
      setProfileErrors(errs);
      return;
    }
    setSubmitting(true);
    try {
      await memberPortalService.updateProfile({
        first_name: profileForm.first_name.trim(),
        middle_name: profileForm.middle_name.trim(),
        last_name: profileForm.last_name.trim(),
        phone: profileForm.phone.trim(),
        gender_code: profileForm.gender_code,
        birth_date: profileForm.birth_date || null,
      });
      showToast('success', 'Your profile has been updated.');
      setEditProfileOpen(false);
      loadData();
    } catch (err) {
      setProfileErrors({ form: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleVenueScan = async (token) => {
    setSubmitting(true);
    setScanError('');
    setScanResult(null);
    try {
      const res = await attendanceService.scanVenue(token);
      setScanResult(res.data);
      loadData();
    } catch (err) {
      setScanError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmRequestPlan = async () => {
    if (!confirmPlan) return;
    setSubmitting(true);
    try {
      await memberPortalService.submitRequest(confirmPlan.id);
      showToast(
        'success',
        `Requested '${confirmPlan.name}'. Settle payment at the front desk to activate.`
      );
      setConfirmPlan(null);
      loadData();
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelPending = async (id) => {
    setSubmitting(true);
    try {
      await memberPortalService.cancelRequest(id);
      showToast('info', 'Pending plan request cancelled.');
      loadData();
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !overview) {
    return (
      <div className="space-y-4">
        <SkeletonCard />
        <SkeletonCard />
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

  /* Tab 1: My Pass */
  if (activeTab === 'my-pass') {
    return (
      <div className="space-y-4">
        {pendingReq && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
            <p className="text-xs font-bold text-amber-900">
              Pending Approval: {pendingReq.plan_name_snapshot} (
              {formatPHP(pendingReq.plan_price_at_purchase)})
            </p>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleCancelPending(pendingReq.id)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-amber-300 text-amber-900"
            >
              Cancel Request
            </button>
          </div>
        )}

        <div className="bg-obsidian text-white rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <img src="/assets/mad-max-logo-dark.svg" alt="Mad Max Gym" className="h-8 w-auto" />
            <img src="/assets/mad-max-badge.svg" alt="Official Seal" className="h-9 w-9" />
          </div>

          <div className="bg-white rounded-xl p-4 flex flex-col items-center">
            <QrCodeSvg
              value={member?.qr_token || member?.member_code}
              size={200}
              title="Member QR Pass"
            />
            <p className="mt-2 text-sm font-bold font-mono-num text-obsidian tracking-wider">
              {member?.member_code}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-base font-bold truncate">{member?.full_name}</p>
              <p className="text-xs text-gray-300">
                {currentSub?.plan_name_snapshot || 'No Active Plan'}
              </p>
            </div>
            <StatusBadge
              variant={displayStatus?.variant || 'inactive'}
              label={displayStatus?.label || 'No Plan'}
            />
          </div>

          {currentSub?.start_date && (
            <div className="pt-3 border-t border-white/10 space-y-2">
              <div className="flex items-center justify-between text-xs font-mono-num text-blue-300">
                <span>
                  {formatShortDate(currentSub.start_date)} → {formatShortDate(currentSub.end_date)}
                </span>
                <strong>{currentSub.display_status?.daysRemaining ?? 0}d left</strong>
              </div>
              {isCurrentlyActive && (
                <div className="w-full h-2 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-royal rounded-full"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  /* Tab 2: Scan Gym QR (Direction 2 Self Check-In) */
  if (activeTab === 'scan-gym') {
    return (
      <div className="space-y-4">
        <div className="bg-white border border-gray-200 rounded-2xl p-4 space-y-4">
          <div>
            <h2 className="text-base font-bold text-obsidian">Scan Static Gym Venue QR</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Point your phone camera at the official Mad Max Gym entrance poster to check in.
            </p>
          </div>

          {scanError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {scanError}
            </div>
          )}

          {scanResult && (
            <div className={`p-3.5 rounded-xl border text-xs ${getAttendanceBannerTone(scanResult)}`}>
              <p className="font-bold text-sm">{scanResult.status_description}</p>
              <p className="mt-0.5">{scanResult.message}</p>
            </div>
          )}

          <QrCameraScanner
            mode="SCAN_VENUE"
            disabled={submitting}
            onDetected={handleVenueScan}
          />
        </div>
      </div>
    );
  }

  /* Tab 3: Active Membership Plans Catalog with Confirmation Modal */
  if (activeTab === 'plans') {
    const confirmValidity = confirmPlan
      ? calculateStackedValidity({
          currentActiveSubscription: currentSub,
          durationDays: confirmPlan.duration_days,
        })
      : null;

    return (
      <div className="space-y-3">
        <div>
          <h2 className="text-base font-bold text-obsidian">Available Membership Plans</h2>
          <p className="text-xs text-gray-500">All prices are 12% BIR VAT-inclusive.</p>
        </div>

        {activePlans.map((plan) => (
          <div
            key={plan.id}
            className="bg-white border border-gray-200 rounded-xl p-4 flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="text-sm font-bold text-obsidian">{plan.name}</p>
              <p className="text-xs text-gray-500 mt-0.5">
                {plan.duration_days} {plan.duration_days === 1 ? 'Day' : 'Days'} •{' '}
                {formatPHP(plan.vat_breakdown?.dailyRate)}/day
              </p>
              <p className="text-base font-bold font-mono-num text-royal mt-1">
                {formatPHP(plan.price)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmPlan(plan)}
              className="px-3.5 py-2.5 rounded-lg text-xs font-semibold text-white btn-tactile-royal shrink-0"
            >
              Request Plan
            </button>
          </div>
        ))}

        <Modal
          open={Boolean(confirmPlan)}
          title="Confirm Plan Request"
          subtitle="Pay at the front desk to activate this membership."
          onClose={() => setConfirmPlan(null)}
        >
          {confirmPlan && confirmValidity && (
            <div className="space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200 space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-gray-500">Plan</span>
                  <strong className="text-obsidian">{confirmPlan.name}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Validity Upon Approval</span>
                  <span className="font-mono-num font-semibold text-emerald-700">
                    {formatShortDate(confirmValidity.startDate)} →{' '}
                    {formatShortDate(confirmValidity.endDate)}
                  </span>
                </div>
                <div className="flex justify-between font-bold pt-1 border-t border-gray-200">
                  <span className="text-obsidian">Total (12% VAT-Inclusive)</span>
                  <span className="font-mono-num text-royal">{formatPHP(confirmPlan.price)}</span>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmPlan(null)}
                  className="px-4 py-2 rounded-lg border border-gray-300 font-semibold text-obsidian"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirmRequestPlan}
                  className="px-4 py-2 rounded-lg text-white font-semibold btn-tactile-royal disabled:opacity-60"
                >
                  {submitting ? 'Submitting...' : 'Submit Plan Request'}
                </button>
              </div>
            </div>
          )}
        </Modal>
      </div>
    );
  }

  /* Tab 4: Profile, Edit Profile Sheet, Attendance History & Sign Out */
  const isProfileDirty =
    profileBaseline && JSON.stringify(profileForm) !== JSON.stringify(profileBaseline);

  return (
    <div className="space-y-4">
      <div className="bg-white border border-gray-200 rounded-xl p-4 flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-base font-bold text-obsidian">{member?.full_name}</p>
          <p className="text-xs font-mono-num text-gray-600">
            {member?.member_code} • {member?.phone}
          </p>
          <p className="text-xs text-gray-500">{member?.email}</p>
        </div>
        <button
          type="button"
          onClick={openEditProfile}
          className="px-3 py-2 rounded-lg text-xs font-semibold border border-gray-300 text-obsidian shrink-0"
        >
          Edit Profile
        </button>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gunmetal">
            Recent Attendance
          </h3>
          <span className="text-xs font-mono-num text-gray-500">
            {member?.total_visits || 0} visits
          </span>
        </div>
        {attLogs.length === 0 ? (
          <p className="text-xs text-gray-500">No check-ins yet.</p>
        ) : (
          <div className="divide-y divide-gray-100">
            {attLogs.slice(0, 6).map((log) => (
              <div key={log.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <StatusBadge
                    variant={getAttendanceStatusVariant(log.status_code)}
                    label={log.status_description}
                  />
                  <p className="text-[11px] text-gray-500 mt-1">{log.scan_mode_description}</p>
                </div>
                <span className="text-[11px] font-mono-num text-gray-500">
                  {formatManilaDateTime(log.checked_in_at, { timeStyle: 'short' })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-gunmetal">
          Subscription History
        </h3>
        {history.slice(0, 5).map((sub) => (
          <div key={sub.id} className="py-2 border-t border-gray-100 flex justify-between text-xs">
            <span className="font-semibold text-obsidian">{sub.plan_name_snapshot}</span>
            <span className="font-mono-num text-gray-600">{formatPHP(sub.plan_price_at_purchase)}</span>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => logout(true)}
        className="w-full min-h-[48px] rounded-xl text-xs font-semibold border border-red-200 bg-white text-red-700"
      >
        Sign Out
      </button>

      <MobileSheet
        open={editProfileOpen}
        title="Edit My Profile"
        subtitle={member?.member_code || ''}
        isDirty={Boolean(isProfileDirty)}
        onClose={() => setEditProfileOpen(false)}
        footer={({ requestClose }) => (
          <>
            <button
              type="button"
              onClick={requestClose}
              className="px-4 py-2.5 rounded-lg text-xs font-semibold border border-gray-300 text-obsidian"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="mob-edit-profile-form"
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg text-xs font-semibold text-white btn-tactile-royal disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Save Profile'}
            </button>
          </>
        )}
      >
        <form id="mob-edit-profile-form" onSubmit={handleSaveProfile} className="space-y-3">
          {profileErrors.form && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {profileErrors.form}
            </div>
          )}
          <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
            <input
              type="text"
              placeholder="First Name *"
              value={profileForm.first_name}
              onChange={(e) => setProfileForm((p) => ({ ...p, first_name: e.target.value }))}
              className="w-full px-3.5 py-3 text-sm border border-gray-300 rounded-lg"
            />
            {profileErrors.first_name && (
              <p className="text-xs text-red-600">{profileErrors.first_name}</p>
            )}
            <input
              type="text"
              placeholder="Middle Name (Optional)"
              value={profileForm.middle_name}
              onChange={(e) => setProfileForm((p) => ({ ...p, middle_name: e.target.value }))}
              className="w-full px-3.5 py-3 text-sm border border-gray-300 rounded-lg"
            />
            <input
              type="text"
              placeholder="Last Name *"
              value={profileForm.last_name}
              onChange={(e) => setProfileForm((p) => ({ ...p, last_name: e.target.value }))}
              className="w-full px-3.5 py-3 text-sm border border-gray-300 rounded-lg"
            />
            {profileErrors.last_name && (
              <p className="text-xs text-red-600">{profileErrors.last_name}</p>
            )}
            <input
              type="tel"
              placeholder="Mobile Phone *"
              value={profileForm.phone}
              onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
              className="w-full px-3.5 py-3 text-sm border border-gray-300 rounded-lg"
            />
            {profileErrors.phone && <p className="text-xs text-red-600">{profileErrors.phone}</p>}
            <select
              value={profileForm.gender_code}
              onChange={(e) => setProfileForm((p) => ({ ...p, gender_code: e.target.value }))}
              className="w-full px-3.5 py-3 text-sm bg-white border border-gray-300 rounded-lg"
            >
              {(genders.length
                ? genders
                : [
                    { code: 'MALE', description: 'Male' },
                    { code: 'FEMALE', description: 'Female' },
                    { code: 'NON_BINARY', description: 'Non-Binary' },
                    { code: 'PREFER_NOT_TO_SAY', description: 'Prefer Not to Say' },
                  ]
              ).map((g) => (
                <option key={g.code} value={g.code}>
                  {g.description}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={profileForm.birth_date}
              onChange={(e) => setProfileForm((p) => ({ ...p, birth_date: e.target.value }))}
              className="w-full px-3.5 py-3 text-sm bg-white border border-gray-300 rounded-lg"
            />
          </div>
        </form>
      </MobileSheet>
    </div>
  );
}
