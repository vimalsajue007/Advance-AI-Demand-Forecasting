import { useState, useEffect } from "react";
import { adminAPI } from "../services/api";
import toast from "react-hot-toast";
import {
  MdPeople, MdStorage, MdAutoGraph, MdAdminPanelSettings,
  MdBlock, MdCheckCircle, MdDelete, MdSearch, MdSupervisorAccount,
} from "react-icons/md";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { SkeletonCard, SkeletonTable } from "../components/ui/Skeleton";

const GREENS = ["#22c55e", "#16a34a", "#4ade80", "#166534"];

export default function AdminPage() {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [userTotal, setUserTotal] = useState(0);
  const [tab, setTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [userSearch, setUserSearch] = useState("");

  useEffect(() => { fetchStats(); fetchUsers(); }, []);

  const fetchStats = async () => {
    try {
      const r = await adminAPI.stats();
      setStats(r.data);
    } catch { toast.error("Failed to load admin stats"); } finally { setLoading(false); }
  };

  const fetchUsers = async (search = "") => {
    try {
      const r = await adminAPI.users({ search, limit: 50 });
      setUsers(r.data.users);
      setUserTotal(r.data.total);
    } catch {}
  };

  const handleToggleActive = async (id) => {
    try {
      const r = await adminAPI.toggleActive(id);
      setUsers((prev) => prev.map((u) => u.id === id ? { ...u, is_active: r.data.is_active } : u));
      toast.success(r.data.message);
    } catch (err) { toast.error(err.response?.data?.detail || "Failed"); }
  };

  const handleToggleAdmin = async (id) => {
    try {
      const r = await adminAPI.toggleAdmin(id);
      setUsers((prev) => prev.map((u) => u.id === id ? { ...u, is_admin: r.data.is_admin } : u));
      toast.success(r.data.message);
    } catch (err) { toast.error(err.response?.data?.detail || "Failed"); }
  };

  const handleDeleteUser = async (id) => {
    if (!confirm("Delete this user? This cannot be undone.")) return;
    try {
      await adminAPI.deleteUser(id);
      setUsers((prev) => prev.filter((u) => u.id !== id));
      toast.success("User deleted");
    } catch (err) { toast.error(err.response?.data?.detail || "Failed"); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-primary-600 rounded-xl flex items-center justify-center">
          <MdAdminPanelSettings className="text-white text-xl" />
        </div>
        <div>
          <h1 className="page-title">Admin Panel</h1>
          <p className="text-primary-500 text-sm">System management and analytics</p>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {loading ? [...Array(4)].map((_, i) => <SkeletonCard key={i} />) : (
          <>
            <AdminStat icon={MdPeople} label="Total Users" value={stats?.total_users ?? 0} sub={`${stats?.active_users} active`} />
            <AdminStat icon={MdStorage} label="Total Datasets" value={stats?.total_datasets ?? 0} />
            <AdminStat icon={MdAutoGraph} label="Total Forecasts" value={stats?.total_forecasts ?? 0} sub={`${stats?.completed_forecasts} completed`} />
            <AdminStat icon={MdCheckCircle} label="Success Rate" value={`${stats?.success_rate ?? 0}%`} sub="forecast success" />
          </>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-primary-100 p-1 rounded-xl w-fit">
        {[
          { key: "overview", label: "Overview" },
          { key: "users", label: `Users (${userTotal})` },
          { key: "activity", label: "Activity" },
        ].map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-150
              ${tab === key ? "bg-white text-primary-900 shadow-sm" : "text-primary-600 hover:text-primary-800"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Overview */}
      {tab === "overview" && (
        <div className="grid lg:grid-cols-2 gap-4 animate-fade-in">
          <div className="glass-card p-5">
            <h2 className="section-title mb-4">Model Performance</h2>
            {stats?.model_stats?.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={stats.model_stats}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#dcfce7" />
                  <XAxis dataKey="model" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} unit="%" />
                  <Tooltip />
                  <Bar dataKey="avg_accuracy" radius={[4, 4, 0, 0]}>
                    {stats.model_stats.map((_, i) => <Cell key={i} fill={GREENS[i % GREENS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : <p className="text-primary-400 text-sm text-center py-10">No data</p>}
          </div>

          <div className="glass-card p-5">
            <h2 className="section-title mb-4">Recent Users</h2>
            <div className="space-y-2">
              {stats?.recent_users?.map((u) => (
                <div key={u.id} className="flex items-center justify-between py-2 border-b border-primary-50">
                  <div>
                    <p className="text-sm font-medium text-primary-900">{u.username}</p>
                    <p className="text-xs text-primary-400">{u.email}</p>
                  </div>
                  <span className="text-xs text-primary-400">{u.created_at}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-card p-5 lg:col-span-2">
            <h2 className="section-title mb-4">Recent Forecasts</h2>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-primary-100">
                    <th className="table-th">Name</th>
                    <th className="table-th">Model</th>
                    <th className="table-th">Status</th>
                    <th className="table-th">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {stats?.recent_forecasts?.map((f) => (
                    <tr key={f.id} className="border-b border-primary-50 hover:bg-primary-50/50">
                      <td className="table-td font-medium">{f.name}</td>
                      <td className="table-td font-mono text-xs">{f.model}</td>
                      <td className="table-td"><StatusBadge status={f.status} /></td>
                      <td className="table-td text-primary-400">{f.created_at}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Users */}
      {tab === "users" && (
        <div className="glass-card p-5 animate-fade-in">
          <div className="flex items-center gap-3 mb-4">
            <div className="relative flex-1 max-w-xs">
              <MdSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-primary-400" />
              <input
                className="input-field pl-9 text-sm"
                placeholder="Search users…"
                value={userSearch}
                onChange={(e) => { setUserSearch(e.target.value); fetchUsers(e.target.value); }}
              />
            </div>
            <span className="text-sm text-primary-500">{userTotal} total users</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-primary-100">
                  <th className="table-th">User</th>
                  <th className="table-th">Datasets</th>
                  <th className="table-th">Forecasts</th>
                  <th className="table-th">Status</th>
                  <th className="table-th">Role</th>
                  <th className="table-th">Joined</th>
                  <th className="table-th">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-primary-50 hover:bg-primary-50/50">
                    <td className="table-td">
                      <p className="font-medium text-primary-900">{u.username}</p>
                      <p className="text-xs text-primary-400">{u.email}</p>
                    </td>
                    <td className="table-td">{u.dataset_count}</td>
                    <td className="table-td">{u.forecast_count}</td>
                    <td className="table-td">
                      <span className={u.is_active ? "badge-success" : "badge-error"}>
                        {u.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="table-td">
                      <span className={u.is_admin ? "badge-info" : "badge"}>
                        {u.is_admin ? "👑 Admin" : "User"}
                      </span>
                    </td>
                    <td className="table-td text-primary-400">{u.created_at}</td>
                    <td className="table-td">
                      <div className="flex items-center gap-2">
                        <button onClick={() => handleToggleActive(u.id)} title={u.is_active ? "Deactivate" : "Activate"}
                          className="text-primary-500 hover:text-primary-700">
                          {u.is_active ? <MdBlock className="text-lg" /> : <MdCheckCircle className="text-lg" />}
                        </button>
                        <button onClick={() => handleToggleAdmin(u.id)} title={u.is_admin ? "Remove admin" : "Make admin"}
                          className="text-blue-500 hover:text-blue-700">
                          <MdSupervisorAccount className="text-lg" />
                        </button>
                        <button onClick={() => handleDeleteUser(u.id)} className="text-red-400 hover:text-red-600">
                          <MdDelete className="text-lg" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Activity */}
      {tab === "activity" && (
        <div className="glass-card p-5 animate-fade-in">
          <h2 className="section-title mb-4">System Activity Log</h2>
          <p className="text-primary-400 text-sm">Recent forecasting activities across all users.</p>
          <div className="mt-4 space-y-2">
            {stats?.recent_forecasts?.map((f) => (
              <div key={f.id} className="flex items-center justify-between p-3 bg-primary-50 rounded-xl">
                <div>
                  <p className="text-sm font-medium text-primary-900">{f.name}</p>
                  <p className="text-xs text-primary-400">Model: {f.model} • User #{f.owner_id}</p>
                </div>
                <div className="text-right">
                  <StatusBadge status={f.status} />
                  <p className="text-xs text-primary-400 mt-1">{f.created_at}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function AdminStat({ icon: Icon, label, value, sub }) {
  return (
    <div className="stat-card">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-primary-500 uppercase tracking-wider">{label}</p>
          <p className="font-display text-2xl font-bold text-primary-900 mt-1">{value}</p>
          {sub && <p className="text-xs text-primary-400 mt-0.5">{sub}</p>}
        </div>
        <div className="w-9 h-9 bg-primary-100 rounded-xl flex items-center justify-center">
          <Icon className="text-primary-600 text-lg" />
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  const map = { completed: "badge-success", running: "badge-info", error: "badge-error", pending: "badge-warning" };
  return <span className={map[status] || "badge-warning"}>{status}</span>;
}
