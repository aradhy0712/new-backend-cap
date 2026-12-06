import { useEffect, useState } from 'react';
import { Plus, Search, Trash2, UserCheck, UserX, X } from 'lucide-react';
import api from '../../services/api';
import AppLayout from '../../components/layout/AppLayout';
import Badge from '../../components/common/Badge';
import ConfirmModal from '../../components/common/ConfirmModal';
import { TableSkeleton } from '../../components/common/Skeleton';
import { useToast } from '../../components/common/ToastProvider';
import { useAuth } from '../../context/AuthContext';

export default function UserManagementPage() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    role: 'student',
    classId: '',
  });
  const [creating, setCreating] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.append('search', search.trim());
      if (roleFilter) params.append('role', roleFilter);

      const [uRes, cRes] = await Promise.all([
        api.get(`/users?${params.toString()}`),
        api.get('/classes'),
      ]);
      setUsers(uRes.data.users || []);
      const clsList = cRes.data.classes || [];
      setClasses(clsList);
      if (clsList.length > 0) {
        setNewUser((prev) => ({ ...prev, classId: prev.classId || clsList[0]._id }));
      }
    } catch (err) {
      showToast({ type: 'error', title: 'Error loading users', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(loadUsers, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, roleFilter]);

  const handleInlineUpdate = async (userId, patch, label) => {
    try {
      await api.patch(`/users/${userId}`, patch);
      showToast({ type: 'success', title: 'User Updated', message: label });
      loadUsers();
    } catch (err) {
      showToast({ type: 'error', title: 'Update rejected', message: err.message });
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      await api.post('/users', {
        ...newUser,
        classId: newUser.role === 'student' ? newUser.classId : newUser.classId || null,
      });
      showToast({ type: 'success', title: 'User Created' });
      setCreateOpen(false);
      setNewUser({
        name: '',
        email: '',
        password: '',
        role: 'student',
        classId: classes[0]?._id || '',
      });
      loadUsers();
    } catch (err) {
      showToast({ type: 'error', title: 'Creation failed', message: err.message });
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/users/${deleteTarget._id}`);
      showToast({ type: 'success', title: 'User Deleted' });
      setDeleteTarget(null);
      loadUsers();
    } catch (err) {
      showToast({ type: 'error', title: 'Delete blocked', message: err.message });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppLayout
      title="User Management"
      subtitle="Promote roles, assign student batches, and activate or deactivate platform accounts"
      actions={
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="h-4 w-4" />
          Create User
        </button>
      }
    >
      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 mb-6 grid sm:grid-cols-2 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email..."
            className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-indigo-500"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white outline-none focus:border-indigo-500"
        >
          <option value="">All Roles</option>
          <option value="student">Students</option>
          <option value="teacher">Teachers / Examiners</option>
          <option value="admin">Admins</option>
        </select>
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <th className="py-3.5 px-5">User</th>
                  <th className="py-3.5 px-4">Role (Promote/Assign)</th>
                  <th className="py-3.5 px-4">Batch / Class</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {users.map((u) => {
                  const isSelf = u._id === currentUser?._id;
                  return (
                    <tr key={u._id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5">
                        <p className="font-bold text-slate-900">
                          {u.name} {isSelf && <Badge tone="indigo">You</Badge>}
                        </p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          disabled={isSelf}
                          value={u.role}
                          onChange={(e) =>
                            handleInlineUpdate(
                              u._id,
                              { role: e.target.value },
                              `Changed ${u.name}'s role to ${e.target.value}`
                            )
                          }
                          className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white disabled:opacity-60"
                        >
                          <option value="student">Student</option>
                          <option value="teacher">Teacher</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          value={u.classId?._id || ''}
                          onChange={(e) =>
                            handleInlineUpdate(
                              u._id,
                              { classId: e.target.value || null },
                              `Updated ${u.name}'s batch`
                            )
                          }
                          className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white max-w-[180px]"
                        >
                          <option value="">No Batch</option>
                          {classes.map((c) => (
                            <option key={c._id} value={c._id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge tone={u.isActive ? 'emerald' : 'rose'}>
                          {u.isActive ? 'Active' : 'Deactivated'}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() =>
                              handleInlineUpdate(
                                u._id,
                                { isActive: !u.isActive },
                                u.isActive ? 'User deactivated' : 'User activated'
                              )
                            }
                            title={u.isActive ? 'Deactivate Account' : 'Activate Account'}
                            className={`p-2 rounded-lg border text-xs disabled:opacity-40 ${
                              u.isActive
                                ? 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            {u.isActive ? (
                              <UserX className="h-4 w-4" />
                            ) : (
                              <UserCheck className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => setDeleteTarget(u)}
                            title="Delete User"
                            className="p-2 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create User Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Create New User</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateUser} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={newUser.name}
                  onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Initial Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newUser.password}
                  onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                  placeholder="Min 6 characters"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Role
                  </label>
                  <select
                    value={newUser.role}
                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="student">Student</option>
                    <option value="teacher">Teacher</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Batch (for Students)
                  </label>
                  <select
                    value={newUser.classId}
                    onChange={(e) => setNewUser({ ...newUser, classId: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="">None</option>
                    {classes.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.code}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold disabled:opacity-60"
                >
                  {creating ? 'Creating...' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete User Account?"
        description={`Are you sure you want to delete ${deleteTarget?.name}? Users with existing exam or attempt history cannot be deleted (deactivate them instead).`}
        confirmLabel="Delete User"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </AppLayout>
  );
}
