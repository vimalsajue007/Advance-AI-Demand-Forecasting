import { useState, useEffect } from "react";
import { dashboardAPI } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell, PieChart, Pie, Legend,
} from "recharts";
import { MdStorage, MdAutoGraph, MdTrendingUp, MdShowChart, MdAccessTime, MdFilterAlt } from "react-icons/md";
import { SkeletonCard, SkeletonChart } from "../components/ui/Skeleton";

const GREENS = ["#4ade80", "#22c55e", "#16a34a", "#166534", "#14532d"];

function StatCard({ icon: Icon, label, value, sub }) {
  return (
    <div className="stat-card animate-scale-in">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-primary-500 uppercase tracking-wider">{label}</p>
          <p className="font-display text-2xl font-bold text-primary-900 mt-1">{value}</p>
          {sub && <p className="text-xs text-primary-400 mt-0.5">{sub}</p>}
        </div>
        <div className="w-9 h-9 bg-primary-100 rounded-xl flex items-center justify-center flex-shrink-0">
          <Icon className="text-primary-600 text-lg" />
        </div>
      </div>
    </div>
  );
}

const GreenTooltip = ({ active, payload, label }) => {
  if (active && payload?.length) {
    return (
      <div className="glass-card px-3 py-2 text-xs">
        <p className="font-semibold text-primary-800">{label}</p>
        <p className="text-primary-600">Value: <strong>{payload[0]?.value?.toLocaleString()}</strong></p>
      </div>
    );
  }
  return null;
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ date_from: "", date_to: "", category: "", region: "" });
  const [showFilters, setShowFilters] = useState(false);

  const fetchStats = async () => {
    setLoading(true);
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([_, v]) => v));
      const [statsRes, actRes] = await Promise.all([
        dashboardAPI.stats(params),
        dashboardAPI.activity({ limit: 8 }),
      ]);
      setStats(statsRes.data);
      setActivity(actRes.data);
    } catch {} finally { setLoading(false); }
  };

  useEffect(() => { fetchStats(); }, []);

  const greetHour = new Date().getHours();
  const greeting = greetHour < 12 ? "Good morning" : greetHour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="page-title">{greeting}, {user?.full_name?.split(" ")[0] || user?.username} 👋</h1>
          <p className="text-primary-500 text-sm mt-1">Here's your demand forecasting overview.</p>
        </div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`btn-secondary flex items-center gap-2 text-sm ${showFilters ? "bg-primary-200" : ""}`}
        >
          <MdFilterAlt /> Filters
        </button>
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="glass-card p-4 animate-slide-up">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="label">From Date</label>
              <input type="date" className="input-field text-sm" value={filters.date_from}
                onChange={(e) => setFilters({ ...filters, date_from: e.target.value })} />
            </div>
            <div>
              <label className="label">To Date</label>
              <input type="date" className="input-field text-sm" value={filters.date_to}
                onChange={(e) => setFilters({ ...filters, date_to: e.target.value })} />
            </div>
            <div>
              <label className="label">Category</label>
              <input className="input-field text-sm" placeholder="e.g. ProductA" value={filters.category}
                onChange={(e) => setFilters({ ...filters, category: e.target.value })} />
            </div>
            <div>
              <label className="label">Region</label>
              <input className="input-field text-sm" placeholder="e.g. North" value={filters.region}
                onChange={(e) => setFilters({ ...filters, region: e.target.value })} />
            </div>
          </div>
          <div className="flex gap-2 mt-3">
            <button onClick={fetchStats} className="btn-primary text-sm">Apply</button>
            <button onClick={() => { setFilters({ date_from: "", date_to: "", category: "", region: "" }); }} className="btn-secondary text-sm">Reset</button>
          </div>
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {loading ? [...Array(4)].map((_, i) => <SkeletonCard key={i} />) : (
          <>
            <StatCard icon={MdStorage} label="Datasets" value={stats?.total_datasets ?? 0} sub="uploaded" />
            <StatCard icon={MdAutoGraph} label="Forecasts" value={stats?.total_forecasts ?? 0} sub="generated" />
            <StatCard icon={MdTrendingUp} label="Total Sales" value={stats?.total_sales ? `$${(stats.total_sales / 1000).toFixed(1)}K` : "—"} sub="historical" />
            <StatCard icon={MdShowChart} label="Avg Accuracy" value={stats?.avg_accuracy ? `${stats.avg_accuracy}%` : "—"} sub="R² score" />
          </>
        )}
      </div>

      {/* Charts row 1 */}
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="glass-card p-5 lg:col-span-2">
          <h2 className="section-title mb-4">Monthly Sales Trends</h2>
          {loading ? <SkeletonChart /> : stats?.monthly_trends?.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={stats.monthly_trends}>
                <defs>
                  <linearGradient id="sg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#dcfce7" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#86efac" }} />
                <YAxis tick={{ fontSize: 11, fill: "#86efac" }} />
                <Tooltip content={<GreenTooltip />} />
                <Area type="monotone" dataKey="sales" stroke="#22c55e" strokeWidth={2} fill="url(#sg)" dot={{ r: 3, fill: "#22c55e" }} />
              </AreaChart>
            </ResponsiveContainer>
          ) : <EmptyChart message="Run forecasts to see monthly trends" />}
        </div>

        <div className="glass-card p-5">
          <h2 className="section-title mb-4">Model Performance</h2>
          {loading ? <SkeletonChart /> : stats?.model_breakdown?.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={stats.model_breakdown} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#dcfce7" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10 }} domain={[0, 100]} unit="%" />
                <YAxis dataKey="model" type="category" tick={{ fontSize: 9 }} width={90} />
                <Tooltip content={<GreenTooltip />} />
                <Bar dataKey="avg_accuracy" radius={[0, 4, 4, 0]}>
                  {stats.model_breakdown.map((_, i) => <Cell key={i} fill={GREENS[i % GREENS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : <EmptyChart message="No model data yet" />}
        </div>
      </div>

      {/* Charts row 2 */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="glass-card p-5">
          <h2 className="section-title mb-4">Top Products</h2>
          {loading ? <SkeletonChart /> : stats?.top_products?.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={stats.top_products.slice(0, 6)} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#dcfce7" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis dataKey="product" type="category" tick={{ fontSize: 10 }} width={70} />
                <Tooltip content={<GreenTooltip />} />
                <Bar dataKey="sales" radius={[0, 4, 4, 0]}>
                  {stats.top_products.slice(0, 6).map((_, i) => <Cell key={i} fill={GREENS[i % GREENS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : <EmptyChart message="No product data" />}
        </div>

        <div className="glass-card p-5">
          <h2 className="section-title mb-4">Region Breakdown</h2>
          {loading ? <SkeletonChart /> : stats?.region_breakdown?.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={stats.region_breakdown} dataKey="sales" nameKey="region" cx="50%" cy="50%" outerRadius={70} label={({ region }) => region}>
                  {stats.region_breakdown.map((_, i) => <Cell key={i} fill={GREENS[i % GREENS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : <EmptyChart message="No region data" />}
        </div>
      </div>

      {/* Activity + Recent Forecasts */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="glass-card p-5">
          <h2 className="section-title mb-4 flex items-center gap-2">
            <MdAccessTime className="text-primary-500" /> Recent Activity
          </h2>
          {activity.length === 0 ? (
            <p className="text-primary-400 text-sm text-center py-6">No activity yet.</p>
          ) : (
            <div className="space-y-2">
              {activity.map((a) => (
                <div key={a.id} className="flex items-center justify-between py-2 border-b border-primary-50">
                  <div>
                    <p className="text-sm font-medium text-primary-900">{a.name}</p>
                    <p className="text-xs text-primary-400 font-mono">{a.model}</p>
                  </div>
                  <div className="text-right">
                    <StatusBadge status={a.status} />
                    {a.accuracy && <p className="text-xs text-primary-600 mt-0.5">{a.accuracy}%</p>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card p-5">
          <h2 className="section-title mb-4">Recent Forecasts</h2>
          {loading ? <SkeletonChart /> : stats?.recent_forecasts?.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-primary-100">
                    <th className="table-th">Name</th>
                    <th className="table-th">Model</th>
                    <th className="table-th">Accuracy</th>
                    <th className="table-th">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.recent_forecasts.map((f) => (
                    <tr key={f.id} className="border-b border-primary-50 hover:bg-primary-50/50">
                      <td className="table-td font-medium text-xs">{f.name}</td>
                      <td className="table-td font-mono text-xs">{f.model}</td>
                      <td className="table-td">{f.accuracy ? <span className="font-semibold text-primary-700">{f.accuracy}%</span> : "—"}</td>
                      <td className="table-td"><StatusBadge status={f.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="text-primary-400 text-sm text-center py-6">No forecasts yet.</p>}
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  const map = { completed: "badge-success", running: "badge-info", error: "badge-error", pending: "badge-warning" };
  return <span className={map[status] || "badge-warning"}>{status}</span>;
}

function EmptyChart({ message }) {
  return (
    <div className="h-48 flex flex-col items-center justify-center text-primary-300">
      <MdAutoGraph className="text-4xl mb-2 text-primary-200" />
      <p className="text-sm">{message}</p>
    </div>
  );
}
