import { useState, useEffect, useRef } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, RadialBarChart, RadialBar
} from "recharts";

const API = "http://localhost:5000/api";

// ── Color for focus score ──
function scoreColor(score) {
  if (score >= 80) return "#22c55e";   // green
  if (score >= 60) return "#f59e0b";   // amber
  if (score >= 40) return "#f97316";   // orange
  return "#ef4444";                     // red
}

// ── Circular progress ring ──
function FocusRing({ score }) {
  const color = scoreColor(score);
  const radius = 80;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (score / 100) * circ;

  return (
    <div className="flex flex-col items-center">
      <svg width="200" height="200" className="transform -rotate-90">
        <circle cx="100" cy="100" r={radius}
          stroke="#1e293b" strokeWidth="16" fill="none" />
        <circle cx="100" cy="100" r={radius}
          stroke={color} strokeWidth="16" fill="none"
          strokeDasharray={circ} strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 0.8s ease" }}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="text-5xl font-bold" style={{ color }}>{score}</span>
        <span className="text-gray-400 text-sm mt-1">Focus Score</span>
      </div>
    </div>
  );
}

// ── Status badge ──
function Badge({ value, label, icon, good }) {
  return (
    <div className={`flex items-center gap-2 px-3 py-2 rounded-lg border ${
      good ? "border-green-700 bg-green-900/30" : "border-red-700 bg-red-900/30"
    }`}>
      <span className="text-lg">{icon}</span>
      <div>
        <div className="text-xs text-gray-400">{label}</div>
        <div className={`text-sm font-semibold ${good ? "text-green-400" : "text-red-400"}`}>
          {value}
        </div>
      </div>
    </div>
  );
}

// ── Component score bar ──
function ComponentBar({ label, value, color }) {
  return (
    <div className="mb-2">
      <div className="flex justify-between text-xs text-gray-400 mb-1">
        <span>{label}</span><span>{value}%</span>
      </div>
      <div className="h-1.5 bg-slate-700 rounded-full">
        <div
          className="h-1.5 rounded-full transition-all duration-500"
          style={{ width: `${value}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [data, setData]         = useState(null);
  const [history, setHistory]   = useState([]);
  const [connected, setConnected] = useState(false);
  const [alerts, setAlerts]     = useState([]);
  const historyRef              = useRef([]);

  // Poll /api/live every 2 seconds
  useEffect(() => {
    const fetchLive = async () => {
      try {
        const res = await fetch(`${API}/live`);
        const json = await res.json();
        setData(json);
        setConnected(true);

        // Update rolling chart history (keep last 30 points)
        const point = {
          time: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
          score: json.focus_score,
        };
        historyRef.current = [...historyRef.current.slice(-29), point];
        setHistory([...historyRef.current]);

        // Track alerts
        if (json.alert_needed) {
          const alert = { time: point.time, score: json.focus_score, id: Date.now() };
          setAlerts(prev => [alert, ...prev.slice(0, 4)]);
        }
      } catch {
        setConnected(false);
      }
    };

    fetchLive();
    const interval = setInterval(fetchLive, 2000);
    return () => clearInterval(interval);
  }, []);

  const score = data?.focus_score ?? 0;
  const comps = data?.components ?? {};

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white">📚 StudyGuard</h1>
          <p className="text-slate-400 text-sm">AI-Powered Study Monitoring</p>
        </div>
        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium ${
          connected ? "bg-green-900/50 text-green-400 border border-green-700"
                    : "bg-red-900/50 text-red-400 border border-red-700"
        }`}>
          <div className={`w-2 h-2 rounded-full ${connected ? "bg-green-400 animate-pulse" : "bg-red-400"}`}/>
          {connected ? "System Online" : "Connecting..."}
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6">

        {/* Focus Ring */}
        <div className="col-span-12 lg:col-span-4 bg-slate-900 rounded-2xl p-6 border border-slate-800">
          <h2 className="text-slate-400 text-sm font-medium mb-4">LIVE FOCUS SCORE</h2>
          <div className="relative flex justify-center items-center h-52">
            <FocusRing score={score} />
          </div>
          <p className="text-center mt-3 text-lg font-semibold"
             style={{ color: scoreColor(score) }}>
            {data?.focus_level ?? "Loading..."}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="bg-slate-800 rounded-xl p-3 text-center">
              <div className="text-2xl font-bold text-blue-400">
                {data?.focused_minutes ?? 0}<span className="text-sm">m</span>
              </div>
              <div className="text-xs text-slate-400 mt-1">Focused Time</div>
            </div>
            <div className="bg-slate-800 rounded-xl p-3 text-center">
              <div className="text-2xl font-bold text-purple-400">
                {data?.session_minutes ?? 0}<span className="text-sm">m</span>
              </div>
              <div className="text-xs text-slate-400 mt-1">Session Time</div>
            </div>
          </div>
        </div>

        {/* Sensor Badges + Component Scores */}
        <div className="col-span-12 lg:col-span-4 space-y-4">
          <div className="bg-slate-900 rounded-2xl p-5 border border-slate-800">
            <h2 className="text-slate-400 text-sm font-medium mb-3">IoT SENSOR STATUS</h2>
            <div className="grid grid-cols-2 gap-2">
              <Badge label="Face Detection"  icon="👤" value={data?.face_present ? "Detected" : "Not Found"} good={data?.face_present} />
              <Badge label="Drowsiness"      icon="😴" value={data?.drowsy ? "Drowsy!" : "Alert"} good={!data?.drowsy} />
              <Badge label="Head Pose"       icon="👁️" value={data?.distracted ? "Distracted!" : "Focused"} good={!data?.distracted} />
              <Badge label="Lighting"        icon="💡" value={`${data?.brightness_score ?? 0}%`} good={(data?.brightness_score ?? 0) >= 60} />
              <Badge label="Noise Level"     icon="🔊" value={`${data?.noise_db ?? 0} dB`} good={(data?.noise_score ?? 0) >= 60} />
              <Badge label="Activity"        icon="💻" value={data?.activity_label ?? "—"} good={(data?.activity_score ?? 0) >= 60} />
            </div>
          </div>

          <div className="bg-slate-900 rounded-2xl p-5 border border-slate-800">
            <h2 className="text-slate-400 text-sm font-medium mb-3">SCORE BREAKDOWN</h2>
            <ComponentBar label="Face Present"   value={comps.face_present ?? 0}     color="#22c55e" />
            <ComponentBar label="Eyes Open"      value={comps.not_drowsy ?? 0}       color="#3b82f6" />
            <ComponentBar label="Head Focus"     value={comps.not_distracted ?? 0}   color="#8b5cf6" />
            <ComponentBar label="Lighting"       value={comps.brightness_score ?? 0} color="#f59e0b" />
            <ComponentBar label="Noise Env"      value={comps.noise_score ?? 0}      color="#06b6d4" />
            <ComponentBar label="Activity"       value={comps.activity_score ?? 0}   color="#ec4899" />
          </div>
        </div>

        {/* Focus History Chart */}
        <div className="col-span-12 lg:col-span-4 space-y-4">
          <div className="bg-slate-900 rounded-2xl p-5 border border-slate-800 h-64">
            <h2 className="text-slate-400 text-sm font-medium mb-3">FOCUS HISTORY (LIVE)</h2>
            <ResponsiveContainer width="100%" height="85%">
              <LineChart data={history}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="time" tick={{ fontSize: 9, fill: "#64748b" }} interval="preserveStartEnd" />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "#64748b" }} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #1e293b", borderRadius: 8 }}
                  labelStyle={{ color: "#94a3b8", fontSize: 11 }}
                />
                <Line type="monotone" dataKey="score" stroke="#3b82f6"
                  strokeWidth={2} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Recent Alerts */}
          <div className="bg-slate-900 rounded-2xl p-5 border border-slate-800">
            <h2 className="text-slate-400 text-sm font-medium mb-3">⚠️ RECENT ALERTS</h2>
            {alerts.length === 0 ? (
              <p className="text-green-400 text-sm">✅ No alerts — great focus!</p>
            ) : (
              <div className="space-y-2">
                {alerts.map(a => (
                  <div key={a.id} className="flex items-center justify-between bg-red-900/20 border border-red-800/40 rounded-lg px-3 py-2">
                    <span className="text-xs text-red-400">Focus dropped to {a.score}%</span>
                    <span className="text-xs text-slate-500">{a.time}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* System stats bar */}
        <div className="col-span-12 bg-slate-900 rounded-2xl p-4 border border-slate-800">
          <div className="flex flex-wrap items-center gap-6 text-sm">
            <div className="flex items-center gap-2">
              <span className="text-slate-400">🔋 Battery:</span>
              <span className="font-semibold">{data?.battery_percent ?? 100}%
                {data?.plugged_in ? " ⚡" : ""}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-400">🖥️ CPU:</span>
              <span className="font-semibold">{data?.cpu_usage ?? 0}%</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-400">🎙️ Noise:</span>
              <span className="font-semibold">{data?.noise_label ?? "—"}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-400">📊 Session Avg:</span>
              <span className="font-semibold" style={{ color: scoreColor(data?.session_avg ?? 0) }}>
                {data?.session_avg ?? 0}%
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-400">👂 EAR Score:</span>
              <span className="font-semibold">{data?.ear_score ?? 0}</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
