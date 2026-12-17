import React, { useCallback, useEffect, useState } from 'react';
import SvgIcon from '../components/common/SvgIcon';
import KebabMenu from '../components/common/KebabMenu';
import { SkeletonTable } from '../components/common/Skeleton';
import StaffDrawer from '../components/drawers/StaffDrawer';
import ResetPasswordModal from '../components/modals/ResetPasswordModal';
import DeactivateAccountModal from '../components/modals/DeactivateAccountModal';
import { staffService } from '../services/staff.service';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const ROLE_BADGE_STYLES = {
  ADMIN: 'bg-obsidian text-white',
  OWNER: 'bg-blue-100 text-royal-dark',
  STAFF: 'bg-gray-100 text-gunmetal',
};

export default function StaffManagementPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [accounts, setAccounts] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState('create');
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [resetAccount, setResetAccount] = useState(null);
  const [toggleAccount, setToggleAccount] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [rolesRes, staffRes] = await Promise.all([
        staffService.listRoles(),
        staffService.list({ search: search.trim() || undefined, role_code: roleFilter }),
      ]);
      setRoles(rolesRes.data.roles || []);
      setAccounts(staffRes.data.accounts || []);
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadData]);

  const canManageAccount = (target) => {
    if (user?.role_code === 'ADMIN') return true;
    if (user?.role_code === 'OWNER') return target.role_code === 'STAFF';
    return false;
  };

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-3">
          <div className="relative flex-1 max-w-sm">
            <SvgIcon
              name="search"
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or email..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-gray-50 border border-gray-300 rounded-lg outline-none focus:bg-white focus:border-royal focus:ring-2 focus:ring-royal/15"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Filter by role"
            className="px-3 py-2 text-sm bg-gray-50 border border-gray-300 rounded-lg outline-none focus:bg-white focus:border-royal"
          >
            <option value="ALL">All Roles</option>
            <option value="ADMIN">Administrator</option>
            <option value="OWNER">Gym Owner</option>
            <option value="STAFF">Front Desk Staff</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            setDrawerMode('create');
            setSelectedAccount(null);
            setDrawerOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white btn-tactile-royal"
        >
          <SvgIcon name="plus" size={16} />
          <span>Add Team Account</span>
        </button>
      </div>

      {/* Staff Directory Table */}
      {loading ? (
        <SkeletonTable rows={5} columns={5} />
      ) : accounts.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-12 text-center">
          <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center">
            <SvgIcon name="staff" size={22} />
          </div>
          <h3 className="text-sm font-bold text-obsidian">No team accounts found</h3>
          <p className="text-xs text-gray-500 mt-1">
            Try adjusting your search or role filter, or add a new account.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-visible">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold uppercase tracking-wider text-gunmetal">
                  <th className="px-5 py-3.5">Name</th>
                  <th className="px-5 py-3.5">Email</th>
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Last Sign-In</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {accounts.map((acc) => {
                  const isSelf = acc.id === user?.id;
                  const manageable = canManageAccount(acc);

                  return (
                    <tr key={acc.id} className="hover:bg-gray-50/80 transition-colors">
                      {/* First Column: Name + Trailing Kebab Menu (UD-015) */}
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-between gap-2 min-w-[210px]">
                          <div className="min-w-0">
                            <p className="font-semibold text-obsidian truncate">
                              {acc.full_name}
                              {isSelf && (
                                <span className="ml-2 px-1.5 py-0.5 text-[10px] font-semibold rounded bg-blue-50 text-royal">
                                  You
                                </span>
                              )}
                            </p>
                          </div>
                          {manageable && (
                            <KebabMenu
                              label={`Actions for ${acc.full_name}`}
                              items={[
                                {
                                  key: 'edit',
                                  label: 'Edit Account',
                                  icon: 'edit',
                                  onClick: () => {
                                    setDrawerMode('edit');
                                    setSelectedAccount(acc);
                                    setDrawerOpen(true);
                                  },
                                },
                                {
                                  key: 'reset',
                                  label: 'Reset Password',
                                  icon: 'key',
                                  onClick: () => setResetAccount(acc),
                                },
                                {
                                  key: 'toggle',
                                  label: acc.is_active ? 'Deactivate Account' : 'Reactivate Account',
                                  icon: acc.is_active ? 'ban' : 'check-circle',
                                  danger: acc.is_active,
                                  disabled: isSelf,
                                  onClick: () => setToggleAccount(acc),
                                },
                              ]}
                            />
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-3.5 text-gray-600">{acc.email}</td>

                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                            ROLE_BADGE_STYLES[acc.role_code] || 'bg-gray-100 text-gunmetal'
                          }`}
                        >
                          {acc.role_description}
                        </span>
                      </td>

                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                            acc.is_active
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-red-50 text-red-700'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              acc.is_active ? 'bg-emerald-500' : 'bg-red-500'
                            }`}
                          />
                          {acc.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>

                      <td className="px-5 py-3.5 text-xs text-gray-500 font-mono-num">
                        {acc.last_login_at
                          ? new Date(acc.last_login_at).toLocaleString('en-PH', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })
                          : 'Never'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <StaffDrawer
        open={drawerOpen}
        mode={drawerMode}
        account={selectedAccount}
        availableRoles={roles}
        onClose={() => setDrawerOpen(false)}
        onSuccess={loadData}
      />

      <ResetPasswordModal
        open={Boolean(resetAccount)}
        account={resetAccount}
        onClose={() => setResetAccount(null)}
        onSuccess={loadData}
      />

      <DeactivateAccountModal
        open={Boolean(toggleAccount)}
        account={toggleAccount}
        onClose={() => setToggleAccount(null)}
        onSuccess={loadData}
      />
    </div>
  );
}
