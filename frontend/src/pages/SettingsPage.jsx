import React, { useCallback, useEffect, useState } from 'react';
import SvgIcon from '../components/common/SvgIcon';
import KebabMenu from '../components/common/KebabMenu';
import Modal from '../components/common/Modal';
import { SkeletonTable } from '../components/common/Skeleton';
import PaginationFooter from '../components/common/PaginationFooter';
import { GymVenueQrModal } from '../components/modals/QrAttendanceModals';
import { settingsService } from '../services/executive.service';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { formatManilaDateTime } from '../utils/formatters';

export default function SettingsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role_code === 'ADMIN';

  const [activeTab, setActiveTab] = useState('profile');
  const [profile, setProfile] = useState({
    gym_name: '',
    contact_phone: '',
    address: '',
    operating_hours: '',
    expiring_soon_days: 3,
    venue_qr_token: '',
  });
  const [profileLoading, setProfileLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [errors, setErrors] = useState({});
  const [venueModalOpen, setVenueModalOpen] = useState(false);

  // Admin-Only System Audit Logs state
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditSearch, setAuditSearch] = useState('');
  const debouncedAuditSearch = useDebounce(auditSearch, 200);
  const [auditPage, setAuditPage] = useState(1);
  const [auditPagination, setAuditPagination] = useState({
    page: 1,
    totalPages: 1,
    total: 0,
    hasMore: false,
  });
  const [selectedAudit, setSelectedAudit] = useState(null);

  useEffect(() => {
    setProfileLoading(true);
    settingsService
      .getProfile()
      .then((res) => {
        if (res.data.profile) {
          setProfile({
            ...res.data.profile,
            expiring_soon_days: Number(res.data.profile.expiring_soon_days || 3),
          });
        }
      })
      .catch((err) => showToast('error', err.message))
      .finally(() => setProfileLoading(false));
  }, [showToast]);

  const loadAuditLogs = useCallback(async () => {
    if (!isAdmin || activeTab !== 'audit') return;
    setAuditLoading(true);
    try {
      const res = await settingsService.listAuditLogs({
        page: auditPage,
        limit: 25,
        search: debouncedAuditSearch.trim() || undefined,
      });
      setAuditLogs(res.data.audit_logs || []);
      if (res.pagination) setAuditPagination(res.pagination);
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setAuditLoading(false);
    }
  }, [isAdmin, activeTab, auditPage, debouncedAuditSearch, showToast]);

  useEffect(() => {
    setAuditPage(1);
  }, [debouncedAuditSearch]);

  useEffect(() => {
    loadAuditLogs();
  }, [loadAuditLogs]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    const name = profile.gym_name.trim();
    const phone = profile.contact_phone.trim();
    const addr = profile.address.trim();
    const days = Number(profile.expiring_soon_days);

    if (name.length < 2 || name.length > 100) {
      nextErrors.gym_name = 'Gym name is required and must be between 2 and 100 characters.';
    }
    const phoneDigits = phone.replace(/[\s\-()]/g, '');
    if (phone.length < 7 || phone.length > 15 || !/^\+?\d{7,15}$/.test(phoneDigits)) {
      nextErrors.contact_phone = 'Please enter a valid gym contact phone number.';
    }
    if (addr.length < 5 || addr.length > 200) {
      nextErrors.address = 'Gym address must be between 5 and 200 characters.';
    }
    if (!Number.isInteger(days) || days < 1 || days > 14) {
      nextErrors.expiring_soon_days =
        'Expiring soon alert threshold must be between 1 and 14 days.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSavingProfile(true);
    setErrors({});
    try {
      const res = await settingsService.updateProfile({
        gym_name: name,
        contact_phone: phone,
        address: addr,
        operating_hours: profile.operating_hours.trim(),
        expiring_soon_days: days,
      });
      setProfile(res.data.profile);
      showToast('success', 'Gym profile settings updated successfully.');
    } catch (err) {
      setErrors({ form: err.message });
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Settings Tabs (Zero Email SMTP Tab per UD-024) */}
      <div className="inline-flex items-center p-1 bg-white border border-gray-200 rounded-xl">
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeTab === 'profile'
              ? 'bg-obsidian text-white'
              : 'text-gunmetal hover:text-obsidian'
          }`}
        >
          Gym Profile &amp; Static Venue QR
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('audit')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeTab === 'audit'
              ? 'bg-obsidian text-white'
              : 'text-gunmetal hover:text-obsidian'
          }`}
        >
          System Audit Logs
        </button>
      </div>

      {/* Tab 1: Gym Profile & Static Venue QR */}
      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white border border-gray-200 rounded-xl p-6">
            <h2 className="text-base font-bold text-obsidian">Gym Branch Profile</h2>
            <p className="text-xs text-gray-500 mt-1">
              Details shown on printable Member QR Passes, Entrance Posters, and expiry alerts.
            </p>

            {errors.form && (
              <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {errors.form}
              </div>
            )}

            {profileLoading ? (
              <div className="mt-5 space-y-4">
                <div className="h-10 rounded-lg skeleton-shimmer" />
                <div className="h-10 rounded-lg skeleton-shimmer" />
                <div className="h-10 rounded-lg skeleton-shimmer" />
              </div>
            ) : (
              <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="set-gym-name" className="block text-xs font-semibold text-gunmetal mb-1.5">
                    Gym Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="set-gym-name"
                    type="text"
                    value={profile.gym_name}
                    onChange={(e) => setProfile((p) => ({ ...p, gym_name: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg outline-none focus:border-royal"
                  />
                  {errors.gym_name && (
                    <p className="mt-1 text-xs text-red-600">{errors.gym_name}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="set-phone" className="block text-xs font-semibold text-gunmetal mb-1.5">
                      Contact Phone <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="set-phone"
                      type="text"
                      value={profile.contact_phone}
                      onChange={(e) => setProfile((p) => ({ ...p, contact_phone: e.target.value }))}
                      className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg outline-none focus:border-royal"
                    />
                    {errors.contact_phone && (
                      <p className="mt-1 text-xs text-red-600">{errors.contact_phone}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="set-threshold" className="block text-xs font-semibold text-gunmetal mb-1.5">
                      Expiring-Soon Alert Threshold (Days) <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="set-threshold"
                      type="number"
                      min={1}
                      max={14}
                      value={profile.expiring_soon_days}
                      onChange={(e) =>
                        setProfile((p) => ({ ...p, expiring_soon_days: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 text-sm font-mono-num border border-gray-300 rounded-lg outline-none focus:border-royal"
                    />
                    {errors.expiring_soon_days && (
                      <p className="mt-1 text-xs text-red-600">{errors.expiring_soon_days}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="set-address" className="block text-xs font-semibold text-gunmetal mb-1.5">
                    Branch Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="set-address"
                    type="text"
                    value={profile.address}
                    onChange={(e) => setProfile((p) => ({ ...p, address: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg outline-none focus:border-royal"
                  />
                  {errors.address && <p className="mt-1 text-xs text-red-600">{errors.address}</p>}
                </div>

                <div>
                  <label htmlFor="set-hours" className="block text-xs font-semibold text-gunmetal mb-1.5">
                    Operating Hours
                  </label>
                  <input
                    id="set-hours"
                    type="text"
                    value={profile.operating_hours}
                    onChange={(e) => setProfile((p) => ({ ...p, operating_hours: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg outline-none focus:border-royal"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-5 py-2.5 rounded-lg text-xs font-semibold text-white btn-tactile-royal disabled:opacity-60"
                  >
                    {savingProfile ? 'Saving...' : 'Save Profile Settings'}
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="lg:col-span-5 bg-white border border-gray-200 rounded-xl p-6 space-y-4 self-start">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-royal/10 text-royal flex items-center justify-center">
                <SvgIcon name="qr" size={20} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-obsidian">Static Gym Venue QR Poster</h2>
                <p className="text-xs text-gray-500">Used by members for Self Check-In</p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200">
              <p className="text-[11px] uppercase tracking-wider font-semibold text-gray-500">
                Active Venue Token
              </p>
              {profileLoading ? (
                <div className="h-5 w-48 mt-1.5 rounded skeleton-shimmer" />
              ) : (
                <p className="text-sm font-bold font-mono-num text-obsidian mt-1 break-all">
                  {profile.venue_qr_token}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setVenueModalOpen(true)}
              className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold text-white btn-tactile-royal"
            >
              View / Print / Regenerate Venue QR Poster
            </button>
          </div>
        </div>
      )}

      {/* Tab 2: Administrator-Only System Audit Logs */}
      {activeTab === 'audit' &&
        (!isAdmin ? (
          <div className="bg-white border border-gray-200 rounded-xl p-10 text-center max-w-xl mx-auto">
            <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-gray-100 text-gunmetal flex items-center justify-center">
              <SvgIcon name="lock" size={22} />
            </div>
            <h2 className="text-base font-bold text-obsidian">Administrator Only</h2>
            <p className="text-xs text-gray-600 mt-1.5">
              Administrator Only — System-wide security audit logs are restricted to the Administrator.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-white border border-gray-200 rounded-xl p-4 flex items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <SvgIcon
                  name="search"
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
                />
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Search audit logs by actor, role, or action..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-gray-50 border border-gray-300 rounded-lg outline-none focus:bg-white focus:border-royal"
                />
              </div>
              <span className="text-xs font-mono-num text-gray-500">
                {auditPagination.total} total events
              </span>
            </div>

            {auditLoading ? (
              <SkeletonTable rows={6} columns={4} />
            ) : (
              <div className="bg-white border border-gray-200 rounded-xl overflow-visible">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold uppercase tracking-wider text-gunmetal">
                        <th className="px-5 py-3.5">Name</th>
                        <th className="px-5 py-3.5">Action Summary</th>
                        <th className="px-5 py-3.5">Target Entity</th>
                        <th className="px-5 py-3.5">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 text-sm">
                      {auditLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-gray-50/80 transition-colors">
                          <td className="px-5 py-3.5">
                            <div className="flex items-start justify-between gap-2 min-w-[200px]">
                              <div className="min-w-0">
                                <p className="font-semibold text-obsidian truncate">
                                  {log.actor_name_snapshot}
                                </p>
                                <p className="text-[11px] text-gray-500">
                                  {log.actor_role_description}
                                </p>
                              </div>
                              <KebabMenu
                                label={`Audit actions for ${log.actor_name_snapshot}`}
                                items={[
                                  {
                                    key: 'details',
                                    label: 'View Audit Details',
                                    icon: 'history',
                                    onClick: () => setSelectedAudit(log),
                                  },
                                ]}
                              />
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-xs text-obsidian">
                            {log.action_summary}
                          </td>
                          <td className="px-5 py-3.5 text-xs font-mono-num text-gray-600">
                            {log.target_entity}
                          </td>
                          <td className="px-5 py-3.5 text-xs font-mono-num text-gray-500 whitespace-nowrap">
                            {formatManilaDateTime(log.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <PaginationFooter
                  pagination={auditPagination}
                  itemLabel="events"
                  onPageChange={setAuditPage}
                />
              </div>
            )}
          </div>
        ))}

      <GymVenueQrModal
        open={venueModalOpen}
        venue={{
          gym_name: profile.gym_name,
          branch_address: profile.address,
          venue_qr_token: profile.venue_qr_token,
        }}
        canRegenerate
        onClose={() => setVenueModalOpen(false)}
        onRegenerated={(updated) =>
          setProfile((prev) => ({
            ...prev,
            venue_qr_token: updated.venue_qr_token,
          }))
        }
      />

      <Modal
        open={Boolean(selectedAudit)}
        title="Audit Event Metadata"
        subtitle={
          selectedAudit
            ? `${selectedAudit.actor_name_snapshot} (${selectedAudit.actor_role_description})`
            : ''
        }
        onClose={() => setSelectedAudit(null)}
        maxWidth="max-w-lg"
      >
        {selectedAudit && (
          <div className="space-y-3 text-xs">
            <p className="font-semibold text-obsidian">{selectedAudit.action_summary}</p>
            <pre className="p-3.5 rounded-lg bg-gray-50 border border-gray-200 font-mono-num text-[11px] overflow-x-auto text-obsidian">
              {JSON.stringify(selectedAudit.metadata || {}, null, 2)}
            </pre>
          </div>
        )}
      </Modal>
    </div>
  );
}
