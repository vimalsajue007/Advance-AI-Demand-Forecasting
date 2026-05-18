import { useState, useEffect } from "react";
import { forecastsAPI, datasetsAPI } from "../services/api";
import toast from "react-hot-toast";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, ReferenceLine, BarChart, Bar, Cell,
} from "recharts";
import { TbBrain } from "react-icons/tb";
import { MdAdd, MdDelete, MdRefresh, MdAutoGraph, MdCompare } from "react-icons/md";
import { SkeletonTable } from "../components/ui/Skeleton";

const GREENS = ["#22c55e", "#16a34a", "#4ade80", "#166534", "#86efac"];

export default function ForecastPage() {
  const [forecasts, setForecasts] = useState([]);
  const [datasets, setDatasets] = useState([]);
  const [models, setModels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [showCompare, setShowCompare] = useState(false);
  const [selected, setSelected] = useState(null);
  const [datasetCols, setDatasetCols] = useState([]);
  const [compareResult, setCompareResult] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  const [form, setForm] = useState({
    name: "", dataset_id: "", model_type: "linear_regression",
    periods: 12, target_column: "", date_column: "", feature_columns: [],
  });

  const [compareForm, setCompareForm] = useState({
    dataset_id: "", target_column: "", date_column: "", periods: 12,
  });

  useEffect(() => {
    Promise.all([forecastsAPI.list(), datasetsAPI.list(), forecastsAPI.getModels()])
      .then(([fr, dr, mr]) => {
        setForecasts(fr.data);
        const dsData = dr.data?.datasets || dr.data || [];
        setDatasets(Array.isArray(dsData) ? dsData.filter((d) => d.status === "processed") : []);
        setModels(mr.data.models || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleDatasetChange = async (id, isCompare = false) => {
    if (isCompare) {
      setCompareForm((f) => ({ ...f, dataset_id: id, target_column: "", date_column: "" }));
    } else {
      setForm((f) => ({ ...f, dataset_id: id, target_column: "", date_column: "", feature_columns: [] }));
    }
    if (!id) return;
    try {
      const r = await datasetsAPI.preview(id);
      setDatasetCols(r.data.columns || []);
    } catch { setDatasetCols([]); }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name || !form.dataset_id || !form.target_column || !form.date_column) {
      toast.error("Please fill in all required fields");
      return;
    }
    setCreating(true);
    try {
      const payload = { ...form, dataset_id: parseInt(form.dataset_id), periods: parseInt(form.periods) };
      const r = await forecastsAPI.create(payload);
      setForecasts((prev) => [r.data, ...prev]);
      toast.success("Forecast started!");
      setShowForm(false);
      setForm({ name: "", dataset_id: "", model_type: "linear_regression", periods: 12, target_column: "", date_column: "", feature_columns: [] });
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to create forecast");
    } finally { setCreating(false); }
  };

  const handleCompare = async (e) => {
    e.preventDefault();
    if (!compareForm.dataset_id || !compareForm.target_column || !compareForm.date_column) {
      toast.error("Please fill all compare fields");
      return;
    }
    setComparing(true);
    try {
      const r = await forecastsAPI.compare({
        dataset_id: parseInt(compareForm.dataset_id),
        target_column: compareForm.target_column,
        date_column: compareForm.date_column,
        periods: parseInt(compareForm.periods),
      });
      setCompareResult(r.data);
      toast.success("Model comparison complete!");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Comparison failed");
    } finally { setComparing(false); }
  };

  const handleDelete = async (id) => {
    if (!confirm("Delete this forecast?")) return;
    await forecastsAPI.delete(id);
    setForecasts((prev) => prev.filter((f) => f.id !== id));
    if (selected?.id === id) setSelected(null);
    toast.success("Deleted");
  };

  const handleRefresh = async (id) => {
    const r = await forecastsAPI.get(id);
    setForecasts((prev) => prev.map((f) => (f.id === id ? r.data : f)));
    if (selected?.id === id) setSelected(r.data);
  };

  const filteredForecasts = forecasts.filter((f) => {
    const matchSearch = !searchTerm || f.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchStatus = !filterStatus || f.status === filterStatus;
    return matchSearch && matchStatus;
  });

  const chartData = selected?.status === "completed" ? buildChartData(selected) : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="page-title">Forecasts</h1>
          <p className="text-primary-500 text-sm mt-1">AI-powered demand predictions</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => { setShowCompare(!showCompare); setShowForm(false); }} className="btn-secondary flex items-center gap-2">
            <MdCompare /> Compare Models
          </button>
          <button onClick={() => { setShowForm(!showForm); setShowCompare(false); }} className="btn-primary flex items-center gap-2">
            <MdAdd /> New Forecast
          </button>
        </div>
      </div>

      {/* Create form */}
      {showForm && (
        <div className="glass-card p-6 animate-slide-up">
          <h2 className="section-title mb-4 flex items-center gap-2"><TbBrain className="text-primary-500" /> Configure Forecast</h2>
          <form onSubmit={handleCreate} className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="label">Forecast Name *</label>
              <input className="input-field" placeholder="e.g. Q4 Demand Forecast" value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label className="label">Dataset *</label>
              <select className="input-field" value={form.dataset_id} onChange={(e) => handleDatasetChange(e.target.value)}>
                <option value="">Select dataset…</option>
                {datasets.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Model *</label>
              <select className="input-field" value={form.model_type} onChange={(e) => setForm({ ...form, model_type: e.target.value })}>
                {models.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
              {form.model_type && (
                <p className="text-xs text-primary-400 mt-1">
                  {models.find((m) => m.value === form.model_type)?.description}
                </p>
              )}
            </div>
            <div>
              <label className="label">Forecast Periods *</label>
              <input type="number" className="input-field" min={1} max={365} value={form.periods}
                onChange={(e) => setForm({ ...form, periods: e.target.value })} />
            </div>
            <div>
              <label className="label">Date Column *</label>
              <select className="input-field" value={form.date_column} onChange={(e) => setForm({ ...form, date_column: e.target.value })} disabled={!datasetCols.length}>
                <option value="">Select date column…</option>
                {datasetCols.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Target Column *</label>
              <select className="input-field" value={form.target_column} onChange={(e) => setForm({ ...form, target_column: e.target.value })} disabled={!datasetCols.length}>
                <option value="">Select target column…</option>
                {datasetCols.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="md:col-span-2 flex gap-3 pt-2">
              <button type="submit" disabled={creating} className="btn-primary flex items-center gap-2">
                {creating && <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                {creating ? "Running…" : "Run Forecast"}
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Compare form */}
      {showCompare && (
        <div className="glass-card p-6 animate-slide-up">
          <h2 className="section-title mb-4 flex items-center gap-2"><MdCompare className="text-primary-500" /> Compare All Models</h2>
          <form onSubmit={handleCompare} className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="label">Dataset *</label>
              <select className="input-field" value={compareForm.dataset_id} onChange={(e) => handleDatasetChange(e.target.value, true)}>
                <option value="">Select…</option>
                {datasets.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Date Column *</label>
              <select className="input-field" value={compareForm.date_column} onChange={(e) => setCompareForm({ ...compareForm, date_column: e.target.value })} disabled={!datasetCols.length}>
                <option value="">Select…</option>
                {datasetCols.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Target Column *</label>
              <select className="input-field" value={compareForm.target_column} onChange={(e) => setCompareForm({ ...compareForm, target_column: e.target.value })} disabled={!datasetCols.length}>
                <option value="">Select…</option>
                {datasetCols.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Periods</label>
              <input type="number" className="input-field" min={1} max={365} value={compareForm.periods}
                onChange={(e) => setCompareForm({ ...compareForm, periods: e.target.value })} />
            </div>
            <div className="md:col-span-2 lg:col-span-4 flex gap-3">
              <button type="submit" disabled={comparing} className="btn-primary flex items-center gap-2">
                {comparing && <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                {comparing ? "Comparing…" : "Run Comparison"}
              </button>
              <button type="button" onClick={() => { setShowCompare(false); setCompareResult(null); }} className="btn-secondary">Cancel</button>
            </div>
          </form>

          {compareResult && (
            <div className="mt-4 pt-4 border-t border-primary-100">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-sm font-semibold text-primary-800">Best Model:</span>
                <span className="badge-success">{compareResult.best_model} — {compareResult.best_accuracy}% accuracy</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-primary-100">
                      <th className="table-th">Model</th>
                      <th className="table-th">R² Score</th>
                      <th className="table-th">MAE</th>
                      <th className="table-th">RMSE</th>
                    </tr>
                  </thead>
                  <tbody>
                    {compareResult.results.map((r) => (
                      <tr key={r.model} className={`border-b border-primary-50 ${r.model === compareResult.best_model ? "bg-primary-50" : ""}`}>
                        <td className="table-td font-mono text-xs">
                          {r.model} {r.model === compareResult.best_model && "⭐"}
                        </td>
                        <td className="table-td font-bold text-primary-700">{r.r2_score ? `${r.r2_score}%` : "—"}</td>
                        <td className="table-td">{r.mae?.toFixed(4) ?? "—"}</td>
                        <td className="table-td">{r.rmse?.toFixed(4) ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="grid lg:grid-cols-5 gap-4">
        {/* Forecasts list */}
        <div className="lg:col-span-2 glass-card p-5">
          <div className="flex items-center gap-2 mb-3">
            <input className="input-field text-sm flex-1" placeholder="Search forecasts…" value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)} />
            <select className="input-field text-sm w-32" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
              <option value="">All</option>
              <option value="completed">Completed</option>
              <option value="running">Running</option>
              <option value="error">Error</option>
            </select>
          </div>
          {loading ? <SkeletonTable rows={4} /> : filteredForecasts.length === 0 ? (
            <p className="text-center text-primary-400 text-sm py-10">No forecasts found.</p>
          ) : (
            <div className="space-y-2 max-h-[500px] overflow-y-auto scrollbar-thin pr-1">
              {filteredForecasts.map((f) => (
                <div
                  key={f.id}
                  onClick={() => f.status === "completed" && setSelected(f)}
                  className={`p-3 rounded-xl border cursor-pointer transition-all duration-150
                    ${selected?.id === f.id ? "border-primary-400 bg-primary-50 shadow-green-glow" : "border-primary-100 hover:border-primary-300 hover:bg-primary-50/50"}
                    ${f.status !== "completed" ? "opacity-70 cursor-default" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-primary-900 truncate">{f.name}</p>
                      <p className="text-xs text-primary-400 font-mono mt-0.5">{f.model_type}</p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <StatusBadge status={f.status} />
                      {f.status === "running" && (
                        <button onClick={(e) => { e.stopPropagation(); handleRefresh(f.id); }} className="text-primary-400 hover:text-primary-600">
                          <MdRefresh className="text-sm" />
                        </button>
                      )}
                      <button onClick={(e) => { e.stopPropagation(); handleDelete(f.id); }} className="text-red-400 hover:text-red-600">
                        <MdDelete className="text-sm" />
                      </button>
                    </div>
                  </div>
                  {f.accuracy_score && (
                    <div className="mt-1.5 flex gap-3 text-xs text-primary-500">
                      <span>R²: <strong className="text-primary-700">{(f.accuracy_score * 100).toFixed(1)}%</strong></span>
                      {f.mae && <span>MAE: <strong>{f.mae.toFixed(2)}</strong></span>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Chart */}
        <div className="lg:col-span-3 glass-card p-5">
          <h2 className="section-title mb-4 flex items-center gap-2">
            <MdAutoGraph className="text-primary-500" />
            {selected ? selected.name : "Select a forecast to visualize"}
          </h2>
          {selected?.status === "completed" && chartData.length > 0 ? (
            <div>
              <div className="flex flex-wrap gap-3 mb-4">
                {selected.accuracy_score && (
                  <div className="bg-primary-50 rounded-lg px-3 py-1.5 text-xs">
                    <span className="text-primary-500">R²</span>
                    <span className="font-bold text-primary-800 ml-1.5">{(selected.accuracy_score * 100).toFixed(1)}%</span>
                  </div>
                )}
                {selected.mae && (
                  <div className="bg-primary-50 rounded-lg px-3 py-1.5 text-xs">
                    <span className="text-primary-500">MAE</span>
                    <span className="font-bold text-primary-800 ml-1.5">{selected.mae.toFixed(3)}</span>
                  </div>
                )}
                {selected.rmse && (
                  <div className="bg-primary-50 rounded-lg px-3 py-1.5 text-xs">
                    <span className="text-primary-500">RMSE</span>
                    <span className="font-bold text-primary-800 ml-1.5">{selected.rmse.toFixed(3)}</span>
                  </div>
                )}
                <div className="bg-primary-50 rounded-lg px-3 py-1.5 text-xs">
                  <span className="text-primary-500">Model</span>
                  <span className="font-bold text-primary-800 ml-1.5">{selected.model_type.replace(/_/g, " ")}</span>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#dcfce7" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#86efac" }} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 10, fill: "#86efac" }} />
                  <Tooltip contentStyle={{ background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: "12px", fontSize: "12px" }} />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <ReferenceLine x={chartData.find((d) => d.type === "forecast")?.date} stroke="#22c55e" strokeDasharray="4 4" />
                  <Line type="monotone" dataKey="historical" stroke="#166534" strokeWidth={2} dot={false} name="Historical" connectNulls />
                  <Line type="monotone" dataKey="forecast" stroke="#22c55e" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 3 }} name="Forecast" connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : selected?.status === "running" ? (
            <div className="h-72 flex flex-col items-center justify-center gap-3 text-primary-500">
              <div className="w-10 h-10 border-4 border-primary-100 border-t-primary-500 rounded-full animate-spin" />
              <p className="text-sm">Model training… click refresh icon to update.</p>
            </div>
          ) : (
            <div className="h-72 flex flex-col items-center justify-center text-primary-300">
              <MdAutoGraph className="text-5xl mb-3 text-primary-200" />
              <p className="text-sm">Click a completed forecast to see its chart</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  const map = { completed: "badge-success", running: "badge-info", error: "badge-error", pending: "badge-warning" };
  return <span className={map[status] || "badge-warning"}>{status}</span>;
}

function buildChartData(forecast) {
  const hist = (forecast.historical_data || []).map((d) => ({ date: d.ds, historical: d.y, forecast: null, type: "historical" }));
  const preds = (forecast.predictions || []).map((d) => ({ date: d.ds, historical: null, forecast: d.yhat, type: "forecast" }));
  return [...hist.slice(-60), ...preds];
}
