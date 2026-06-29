import { useState, useEffect } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, LineChart, Line
} from "recharts";

const API = "http://localhost:5000/api";

export default function Reports() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    fetch(`${API}/summary`)
      .then(r => r.json())
      .then(d => { setSummary(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const scoreColor = (s) =>
    s >= 80 ? "#22c55e" : s >= 60 ? "#f59e0b" : s >= 40 ? "#f97316" : "#ef4444";

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const res = await fetch(`${API}/report/pdf`);
      if (res.ok) {
        const blob = await res.blob();
        const url  = URL.createObjectURL(blob);
        const a    = document.createElement("a");
        a.href     = url;
        a.download = `studyguard_report_${summary?.date ?? "today"}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch {
      alert("PDF report endpoint not available. Check backend.");
    }
    setDownloading(false);
  };

  const chartData = (summary?.readings ?? [])
    .map(r => ({ time: r.time_str?.slice(11, 16) ?? "", score: r.focus_score }))
    .reverse();

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold">📋 Study Reports</h1>
          <p className="text-slate-400 text-sm">Daily summary of your study session</p>
        </div>
        <button
          onClick={handleDownload}
          disabled={downloading}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50
            px-4 py-2 rounded-xl text-sm font-semibold transition"
        >
          {downloading ? "Generating..." : "⬇️ Download PDF Report"}
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full"/>
        </div>
      ) : summary?.message ? (
        <div className="bg-slate-900 rounded-2xl p-8 text-center border border-slate-800">
          <p className="text-4xl mb-4">📭</p>
          <p className="text-slate-400">{summary.message}</p>
          <p className="text-slate-500 text-sm mt-2">Start a study session to see your report here.</p>
        </div>
      ) : (
        <div className="grid grid-cols-12 gap-6">

          {/* Summary Cards */}
          <div className="col-span-12 grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Average Focus",  value: `${summary?.avg_focus ?? 0}%`, icon: "📊", color: scoreColor(summary?.avg_focus ?? 0) },
              { label: "Peak Focus",     value: `${summary?.max_focus ?? 0}%`, icon: "🏆", color: "#22c55e" },
              { label: "Lowest Focus",   value: `${summary?.min_focus ?? 0}%`, icon: "📉", color: "#ef4444" },
              { label: "Data Points",    value: summary?.total_readings ?? 0,  icon: "📍", color: "#3b82f6" },
            ].map((c, i) => (
              <div key={i} className="bg-slate-900 rounded-2xl p-5 border border-slate-800">
                <p className="text-2xl mb-1">{c.icon}</p>
                <p className="text-2xl font-bold" style={{ color: c.color }}>{c.value}</p>
                <p className="text-slate-400 text-sm mt-1">{c.label}</p>
              </div>
            ))}
          </div>

          {/* Focus Timeline Chart */}
          <div className="col-span-12 md:col-span-8 bg-slate-900 rounded-2xl p-6 border border-slate-800">
            <h2 className="text-slate-400 text-sm font-medium mb-4">FOCUS TIMELINE TODAY</h2>
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="time" tick={{ fontSize: 11, fill: "#64748b" }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748b" }} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #1e293b", borderRadius: 8 }}
                />
                <Line type="monotone" dataKey="score" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Score Distribution */}
          <div className="col-span-12 md:col-span-4 bg-slate-900 rounded-2xl p-6 border border-slate-800">
            <h2 className="text-slate-400 text-sm font-medium mb-4">FOCUS DISTRIBUTION</h2>
            {(() => {
              const readings = summary?.readings ?? [];
              const bands = [
                { label: "High (80–100)", count: readings.filter(r => r.focus_score >= 80).length, color: "#22c55e" },
                { label: "Med (60–79)",   count: readings.filter(r => r.focus_score >= 60 && r.focus_score < 80).length, color: "#f59e0b" },
                { label: "Low (40–59)",   count: readings.filter(r => r.focus_score >= 40 && r.focus_score < 60).length, color: "#f97316" },
                { label: "Poor (<40)",    count: readings.filter(r => r.focus_score < 40).length, color: "#ef4444" },
              ];
              return (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={bands} layout="vertical">
                    <XAxis type="number" tick={{ fontSize: 10, fill: "#64748b" }} />
                    <YAxis type="category" dataKey="label" width={90} tick={{ fontSize: 10, fill: "#94a3b8" }} />
                    <Tooltip contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #1e293b", borderRadius: 8 }} />
                    <Bar dataKey="count" fill="#3b82f6" radius={[0, 4, 4, 0]}>
                      {bands.map((b, i) => (
                        <rect key={i} fill={b.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              );
            })()}
          </div>

          {/* Raw data table */}
          <div className="col-span-12 bg-slate-900 rounded-2xl p-6 border border-slate-800">
            <h2 className="text-slate-400 text-sm font-medium mb-4">RECENT READINGS</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-slate-500 border-b border-slate-800">
                    <th className="text-left pb-2">Time</th>
                    <th className="text-left pb-2">Focus</th>
                    <th className="text-left pb-2">Face</th>
                    <th className="text-left pb-2">Drowsy</th>
                    <th className="text-left pb-2">Noise (dB)</th>
                    <th className="text-left pb-2">CPU %</th>
                  </tr>
                </thead>
                <tbody>
                  {(summary?.readings ?? []).slice().reverse().map((r, i) => (
                    <tr key={i} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition">
                      <td className="py-2 text-slate-400">{r.time_str?.slice(11, 16) ?? "—"}</td>
                      <td className="py-2 font-bold" style={{ color: scoreColor(r.focus_score ?? 0) }}>
                        {r.focus_score ?? 0}%
                      </td>
                      <td className="py-2">{r.face_present ? "✅" : "❌"}</td>
                      <td className="py-2">{r.drowsy ? "😴" : "👁️"}</td>
                      <td className="py-2 text-slate-300">{r.noise_db ?? 0}</td>
                      <td className="py-2 text-slate-300">{r.cpu_usage ?? 0}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
