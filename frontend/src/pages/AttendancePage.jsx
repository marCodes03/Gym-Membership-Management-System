import React, { useCallback, useEffect, useState } from 'react';
import SvgIcon from '../components/common/SvgIcon';
import KebabMenu from '../components/common/KebabMenu';
import StatusBadge from '../components/common/StatusBadge';
import QrCameraScanner from '../components/common/QrCameraScanner';
import { SkeletonCard, SkeletonTable } from '../components/common/Skeleton';
import PaginationFooter from '../components/common/PaginationFooter';
import SubscriptionDrawer from '../components/drawers/SubscriptionDrawer';
import {
  ApproveRequestModal,
  UnfreezeModal,
} from '../components/modals/SubscriptionActionModals';
import {
  GymVenueQrModal,
  MemberPassModal,
} from '../components/modals/QrAttendanceModals';
import { attendanceService } from '../services/attendance.service';
import { memberService } from '../services/member.service';
import { planService } from '../services/plan.service';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import {
  formatManilaDateTime,
  getAttendanceBannerTone,
  getAttendanceStatusVariant,
} from '../utils/formatters';

const PERIOD_TABS = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: 'Last 7 Days' },
  { key: 'month', label: 'This Month' },
];

export default function AttendancePage({ onNavigate }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canRegenerateVenue = user?.role_code === 'ADMIN' || user?.role_code === 'OWNER';

  const [activePlans, setActivePlans] = useState([]);
  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState({
    granted_today: 0,
    self_checkins_today: 0,
    staff_scans_today: 0,
    denied_today: 0,
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 1,
    hasMore: false,
  });
  const [loading, setLoading] = useState(true);

  const [period, setPeriod] = useState('today');
  const [scanModeFilter, setScanModeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [ledgerSearch, setLedgerSearch] = useState('');
  const debouncedLedgerSearch = useDebounce(ledgerSearch, 180);
  const [page, setPage] = useState(1);

  // Quick Front-Desk Lookup state
  const [lookupQuery, setLookupQuery] = useState('');
  const debouncedLookup = useDebounce(lookupQuery, 200);
  const [lookupResults, setLookupResults] = useState([]);
  const [lookupLoading, setLookupLoading] = useState(false);

  // Live Scan Result Banner state
  const [scanning, setScanning] = useState(false);
  const [scanBanner, setScanBanner] = useState(null);

  // Modals & Remediation Drawers
  const [venueModalOpen, setVenueModalOpen] = useState(false);
  const [venueData, setVenueData] = useState(null);
  const [passMember, setPassMember] = useState(null);
  const [renewMember, setRenewMember] = useState(null);
  const [approveMember, setApproveMember] = useState(null);
  const [unfreezeMember, setUnfreezeMember] = useState(null);

  useEffect(() => {
    planService
      .list({ status: 'ACTIVE' })
      .then((res) => setActivePlans(res.data.plans || []))
      .catch(() => {});
  }, []);

  // 4-Second Auto-Reset on Granted / Cooldown Feedback Card (US-ATT-01)
  useEffect(() => {
    if (!scanBanner) return;
    if (scanBanner.status_code !== 'GRANTED' && !scanBanner.cooldown_active) return;
    const timer = setTimeout(() => setScanBanner(null), 4000);
    return () => clearTimeout(timer);
  }, [scanBanner]);

  const openRemediation = async (memberCodeOrId, actionType) => {
    try {
      const res = await memberService.list({ search: memberCodeOrId, limit: 5 });
      const found =
        (res.data.members || []).find(
          (m) => m.id === memberCodeOrId || m.member_code === memberCodeOrId
        ) || res.data.members?.[0];
      if (!found) {
        showToast('error', 'Could not load member record for remediation.');
        return;
      }
      if (actionType === 'approve' && found.pending_request) setApproveMember(found);
      else if (actionType === 'unfreeze' && found.current_subscription) setUnfreezeMember(found);
      else setRenewMember(found);
    } catch (err) {
      showToast('error', err.message);
    }
  };

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await attendanceService.listLogs({
        period,
        scan_mode: scanModeFilter,
        status: statusFilter,
        search: debouncedLedgerSearch.trim() || undefined,
        page,
        limit: 25,
      });
      setLogs(res.data.logs || []);
      if (res.data.summary) setSummary(res.data.summary);
      if (res.pagination) setPagination(res.pagination);
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [period, scanModeFilter, statusFilter, debouncedLedgerSearch, page, showToast]);

  useEffect(() => {
    setPage(1);
  }, [period, scanModeFilter, statusFilter, debouncedLedgerSearch]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  // Quick Front-Desk Member Lookup
  useEffect(() => {
    if (!debouncedLookup.trim()) {
      setLookupResults([]);
      return;
    }
    let active = true;
    setLookupLoading(true);
    memberService
      .list({ search: debouncedLookup.trim(), limit: 5 })
      .then((res) => {
        if (active) setLookupResults(res.data.members || []);
      })
      .catch(() => {
        if (active) setLookupResults([]);
      })
      .finally(() => {
        if (active) setLookupLoading(false);
      });
    return () => {
      active = false;
    };
  }, [debouncedLookup]);

  const handleCheckIn = async (qrOrCode, scanModeCode = 'STAFF_SCANNED_MEMBER') => {
    setScanning(true);
    try {
      const res = await attendanceService.scanMember({
        qr_or_code: qrOrCode,
        scan_mode_code: scanModeCode,
      });
      setScanBanner(res.data);
      loadLogs();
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

  const openVenueModal = async () => {
    try {
      const res = await attendanceService.getVenueQr();
      setVenueData(res.data.venue);
      setVenueModalOpen(true);
    } catch (err) {
      showToast('error', err.message);
    }
  };

  return (
    <div className="space-y-5">
      {/* 4-Card KPI Summary Strip */}
      {loading && logs.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <p className="text-xs font-semibold text-gray-500">Today&rsquo;s Check-Ins</p>
            <p className="text-2xl font-bold font-mono-num text-emerald-700 mt-1.5">
              {summary.granted_today}
            </p>
            <p className="text-[11px] text-gray-500 mt-1">Verified entries granted</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <p className="text-xs font-semibold text-gray-500">Self Check-Ins (Gym QR)</p>
            <p className="text-2xl font-bold font-mono-num text-royal mt-1.5">
              {summary.self_checkins_today}
            </p>
            <p className="text-[11px] text-gray-500 mt-1">Members scanned venue poster</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <p className="text-xs font-semibold text-gray-500">Staff Scans (Member QR)</p>
            <p className="text-2xl font-bold font-mono-num text-obsidian mt-1.5">
              {summary.staff_scans_today}
            </p>
            <p className="text-[11px] text-gray-500 mt-1">Front-desk scans &amp; lookups</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <p className="text-xs font-semibold text-gray-500">Denied Entry Attempts Today</p>
            <p className="text-2xl font-bold font-mono-num text-red-700 mt-1.5">
              {summary.denied_today}
            </p>
            <p className="text-[11px] text-gray-500 mt-1">Expired, frozen, or pending</p>
          </div>
        </div>
      )}

      {/* Live Scan Result Feedback Banner (4s Auto-Reset + 1-Click Remediation per US-ATT-01) */}
      {scanBanner && (
        <div
          className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${getAttendanceBannerTone(
            scanBanner
          )}`}
        >
          <div>
            <p className="text-sm font-bold">{scanBanner.status_description}</p>
            <p className="text-xs mt-0.5">{scanBanner.message}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {scanBanner.status_code === 'DENIED_FROZEN' && scanBanner.member?.member_code && (
              <button
                type="button"
                onClick={() => openRemediation(scanBanner.member.member_code, 'unfreeze')}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white btn-tactile-royal"
              >
                Unfreeze Now
              </button>
            )}
            {scanBanner.status_code === 'DENIED_PENDING' && scanBanner.member?.member_code && (
              <button
                type="button"
                onClick={() => openRemediation(scanBanner.member.member_code, 'approve')}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white btn-tactile-royal"
              >
                Approve &amp; Activate Now
              </button>
            )}
            {(scanBanner.status_code === 'DENIED_EXPIRED' ||
              scanBanner.status_code === 'DENIED_NO_PLAN') &&
              scanBanner.member?.member_code && (
                <button
                  type="button"
                  onClick={() => openRemediation(scanBanner.member.member_code, 'renew')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white btn-tactile-royal"
                >
                  Renew Membership Now
                </button>
              )}
            <button
              type="button"
              onClick={() => setScanBanner(null)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/80 hover:bg-white border border-current/20"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Top Check-In Terminal Split Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Scan Member QR Code */}
        <div className="lg:col-span-7 bg-white border border-gray-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-obsidian">Direction 1 — Scan Member QR Code</h2>
              <p className="text-xs text-gray-500">
                Use webcam/phone camera or a USB barcode scanner for instant check-in.
              </p>
            </div>
            <button
              type="button"
              onClick={openVenueModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-gray-300 text-obsidian hover:bg-gray-50"
            >
              <SvgIcon name="qr" size={14} />
              <span>Venue QR Poster</span>
            </button>
          </div>

          <QrCameraScanner
            mode="SCAN_MEMBER"
            disabled={scanning}
            onDetected={(code) => handleCheckIn(code, 'STAFF_SCANNED_MEMBER')}
          />
        </div>

        {/* Right: Quick Front-Desk Member Lookup Fallback */}
        <div className="lg:col-span-5 bg-white border border-gray-200 rounded-xl p-5 flex flex-col gap-4">
          <div>
            <h2 className="text-sm font-bold text-obsidian">Quick Front-Desk Member Lookup</h2>
            <p className="text-xs text-gray-500">
              Fallback when a member&rsquo;s phone battery is dead — search by Name, Phone, or ID.
            </p>
          </div>

          <div className="relative">
            <SvgIcon
              name="search"
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
            />
            <input
              type="text"
              value={lookupQuery}
              onChange={(e) => setLookupQuery(e.target.value)}
              placeholder="Search member name, phone, or MEM-..."
              className="w-full pl-9 pr-3 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-lg outline-none focus:bg-white focus:border-royal focus:ring-2 focus:ring-royal/15"
            />
          </div>

          <div className="flex-1 divide-y divide-gray-100 overflow-y-auto max-h-64">
            {lookupLoading ? (
              <div className="py-4 space-y-2">
                <div className="h-10 rounded-lg skeleton-shimmer" />
                <div className="h-10 rounded-lg skeleton-shimmer" />
              </div>
            ) : !lookupQuery.trim() ? (
              <p className="text-xs text-gray-500 py-8 text-center">
                Start typing a member&rsquo;s name, phone number, or ID for 1-click check-in.
              </p>
            ) : lookupResults.length === 0 ? (
              <p className="text-xs text-gray-500 py-8 text-center">
                No members found matching &ldquo;{lookupQuery}&rdquo;.
              </p>
            ) : (
              lookupResults.map((mem) => (
                <div key={mem.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-obsidian truncate">{mem.full_name}</p>
                    <p className="text-[11px] font-mono-num text-gray-500">
                      {mem.member_code} • {mem.display_status?.label}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={scanning}
                    onClick={() => handleCheckIn(mem.member_code || mem.phone, 'STAFF_MANUAL_LOOKUP')}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white btn-tactile-royal disabled:opacity-60 shrink-0"
                  >
                    Check In
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Live Attendance Usage Ledger */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 bg-gray-100 rounded-lg self-start">
            {PERIOD_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setPeriod(tab.key)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  period === tab.key
                    ? 'bg-white text-obsidian shadow-sm'
                    : 'text-gunmetal hover:text-obsidian'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <SvgIcon
                name="search"
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
              />
              <input
                type="text"
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder="Filter ledger..."
                className="pl-8 pr-3 py-1.5 text-xs bg-gray-50 border border-gray-300 rounded-lg outline-none focus:bg-white focus:border-royal"
              />
            </div>

            <select
              value={scanModeFilter}
              onChange={(e) => setScanModeFilter(e.target.value)}
              aria-label="Filter by scan mode"
              className="px-3 py-1.5 text-xs bg-gray-50 border border-gray-300 rounded-lg outline-none focus:border-royal"
            >
              <option value="ALL">All Modes</option>
              <option value="STAFF_SCANNED_MEMBER">Scanned by Staff (Member QR)</option>
              <option value="MEMBER_SCANNED_GYM">Self Check-In (Scanned Gym QR)</option>
              <option value="STAFF_MANUAL_LOOKUP">Front-Desk Lookup</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by attendance status"
              className="px-3 py-1.5 text-xs bg-gray-50 border border-gray-300 rounded-lg outline-none focus:border-royal"
            >
              <option value="ALL">All Statuses</option>
              <option value="GRANTED">Access Granted</option>
              <option value="DENIED">Denied Attempts</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <SkeletonTable rows={5} columns={5} />
      ) : logs.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-12 text-center">
          <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-gray-100 text-gray-500 flex items-center justify-center">
            <SvgIcon name="attendance" size={22} />
          </div>
          <h3 className="text-sm font-bold text-obsidian">No attendance records found.</h3>
          <p className="text-xs text-gray-500 mt-1">
            Scan a Member QR code or have a member scan the Static Gym Venue QR poster to log attendance.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-visible">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold uppercase tracking-wider text-gunmetal">
                  <th className="px-5 py-3.5">Name</th>
                  <th className="px-5 py-3.5">Check-In Time</th>
                  <th className="px-5 py-3.5">Scan Mode</th>
                  <th className="px-5 py-3.5">Plan Snapshot &amp; Validity</th>
                  <th className="px-5 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {logs.map((row) => (
                  <tr key={row.id} className="hover:bg-gray-50/80 transition-colors">
                    {/* First Column: Name + Trailing Kebab Menu (UD-015) */}
                    <td className="px-5 py-3.5 align-top">
                      <div className="flex items-start justify-between gap-2 min-w-[210px]">
                        <div className="min-w-0">
                          <p className="font-semibold text-obsidian truncate">
                            {row.member_full_name}
                          </p>
                          <p className="text-[11px] font-mono-num text-gray-500">
                            {row.member_code}
                          </p>
                        </div>
                        <KebabMenu
                          label={`Actions for ${row.member_full_name}`}
                          items={[
                            {
                              key: 'pass',
                              label: 'View Member QR Pass',
                              icon: 'qr',
                              onClick: () =>
                                setPassMember({
                                  full_name: row.member_full_name,
                                  member_code: row.member_code,
                                  qr_token: row.qr_token,
                                  statusBadge: {
                                    variant: getAttendanceStatusVariant(row.status_code),
                                    label: row.status_description,
                                  },
                                }),
                            },
                            {
                              key: 'approve',
                              label: 'Approve Pending Request',
                              icon: 'check-circle',
                              accent: true,
                              hidden: row.status_code !== 'DENIED_PENDING',
                              onClick: () => openRemediation(row.member_code, 'approve'),
                            },
                            {
                              key: 'unfreeze',
                              label: 'Unfreeze Membership',
                              icon: 'play',
                              hidden: row.status_code !== 'DENIED_FROZEN',
                              onClick: () => openRemediation(row.member_code, 'unfreeze'),
                            },
                            {
                              key: 'renew',
                              label: 'Enroll / Renew Plan',
                              icon: 'plans',
                              hidden: !['DENIED_EXPIRED', 'DENIED_NO_PLAN'].includes(row.status_code),
                              onClick: () => openRemediation(row.member_code, 'renew'),
                            },
                            {
                              key: 'profile',
                              label: 'View Member Details',
                              icon: 'members',
                              hidden: !onNavigate,
                              onClick: () => onNavigate('members'),
                            },
                          ]}
                        />
                      </div>
                    </td>

                    <td className="px-5 py-3.5 align-top whitespace-nowrap text-xs font-mono-num text-obsidian">
                      {formatManilaDateTime(row.checked_in_at)}
                    </td>

                    <td className="px-5 py-3.5 align-top whitespace-nowrap">
                      <span className="inline-flex px-2.5 py-0.5 rounded-md bg-gray-100 text-gunmetal text-xs font-medium">
                        {row.scan_mode_description}
                      </span>
                    </td>

                    <td className="px-5 py-3.5 align-top text-xs">
                      {row.status_code === 'GRANTED' ? (
                        <span className="font-semibold text-obsidian">
                          {row.plan_name_snapshot}
                          <span className="font-mono-num text-gray-500 font-normal">
                            {' '}
                            • {row.days_remaining_snapshot} Days Left
                          </span>
                        </span>
                      ) : (
                        <span className="text-red-700">{row.denial_reason}</span>
                      )}
                    </td>

                    <td className="px-5 py-3.5 align-top whitespace-nowrap">
                      <StatusBadge
                        variant={getAttendanceStatusVariant(row.status_code)}
                        label={row.status_description}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <PaginationFooter
            pagination={pagination}
            itemLabel="records"
            onPageChange={setPage}
          />
        </div>
      )}

      <GymVenueQrModal
        open={venueModalOpen}
        venue={venueData}
        canRegenerate={canRegenerateVenue}
        onClose={() => setVenueModalOpen(false)}
        onRegenerated={(updatedVenue) => setVenueData(updatedVenue)}
      />

      <MemberPassModal
        open={Boolean(passMember)}
        member={passMember}
        statusBadge={passMember?.statusBadge}
        onClose={() => setPassMember(null)}
      />

      <SubscriptionDrawer
        open={Boolean(renewMember)}
        member={renewMember}
        activePlans={activePlans}
        onClose={() => setRenewMember(null)}
        onSuccess={loadLogs}
      />

      <ApproveRequestModal
        open={Boolean(approveMember)}
        member={approveMember}
        onClose={() => setApproveMember(null)}
        onSuccess={loadLogs}
      />

      <UnfreezeModal
        open={Boolean(unfreezeMember)}
        member={unfreezeMember}
        onClose={() => setUnfreezeMember(null)}
        onSuccess={loadLogs}
      />
    </div>
  );
}
