import { useState, useEffect, useCallback } from "react";
import {
  RadialBarChart, RadialBar, ResponsiveContainer,
  LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid,
} from "recharts";

const API = "http://localhost:5000/api";

const LEVEL_COLOR = {
  High:      "#22c55e",
  Medium:    "#f59e0b",
  Low:       "#f97316",
  "Very Low":"#ef4444",
};

function ScoreGauge({ score, level }) {
  const color = LEVEL_COLOR[level] || "#6b7280";

  return (
    <div style={{ textAlign: "center" }}>
      <ResponsiveContainer width="100%" height={220}>
        <RadialBarChart
          innerRadius="60%"
          outerRadius="90%"
          startAngle={225}
          endAngle={-45}
          data={[{ value: 100, fill: "#1e293b" }, { value: score, fill: color }]}
        >
          <RadialBar dataKey="value" cornerRadius={8} />
        </RadialBarChart>
      </ResponsiveContainer>
      <div style={{ marginTop: -60 }}>
        <div style={{ fontSize: 52, fontWeight: 800, color, lineHeight: 1 }}>
          {Math.round(score)}
        </div>
        <div style={{ fontSize: 13, color: "#94a3b8", marginTop: 4 }}>
          Focus Score
        </div>
        <span style={{
          display: "inline-block",
          marginTop: 8,
          padding: "3px 14px",
          borderRadius: 999,
          background: color + "22",
          color,
          fontWeight: 700,
          fontSize: 13,
        }}>
          {level}
        </span>
      </div>
    </div>
  );
}

function MetricCard({ label, value, unit = "", icon, ok }) {
  return (
    <div style={{
      background: "#0f172a",
      border: "1px solid #1e293b",
      borderRadius: 12,
      padding: "14px 18px",
      display: "flex",
      alignItems: "center",
      gap: 12,
    }}>
      <div style={{
        fontSize: 22,
        width: 40, height: 40,
        display: "flex", alignItems: "center", justifyContent: "center",
        borderRadius: 10,
        background: ok === undefined ? "#1e293b" : ok ? "#16a34a22" : "#dc262622",
      }}>
        {icon}
      </div>
      <div>
        <div style={{ fontSize: 11, color: "#64748b", textTransform: "uppercase", letterSpacing: 1 }}>
          {label}
        </div>
        <div style={{ fontSize: 18, fontWeight: 700, color: "#f1f5f9" }}>
          {value}{unit}
        </div>
      </div>
      {ok !== undefined && (
        <div style={{ marginLeft: "auto", fontSize: 16 }}>
          {ok ? "✅" : "❌"}
        </div>
      )}
    </div>
  );
}

function BreakdownBar({ label, value, color }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
        <span style={{ fontSize: 12, color: "#94a3b8" }}>{label}</span>
        <span style={{ fontSize: 12, fontWeight: 700, color: "#f1f5f9" }}>{Math.round(value)}%</span>
      </div>
      <div style={{ background: "#1e293b", borderRadius: 6, height: 8, overflow: "hidden" }}>
        <div style={{
          width: `${value}%`,
          height: "100%",
          background: color,
          borderRadius: 6,
          transition: "width 0.6s ease",
        }} />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [live, setLive]       = useState(null);
  const [history, setHistory] = useState([]);
  const [error, setError]     = useState(null);

  const fetchLive = useCallback(async () => {
    try {
      const res  = await fetch(`${API}/live`);
      const data = await res.json();
      setLive(data);
      setError(null);
      setHistory(prev => {
        const next = [...prev, {
          time:  new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
          score: data.focus?.focus_score ?? 0,
        }];
        return next.slice(-60);
      });
    } catch {
      setError("Backend not reachable. Make sure app.py is running.");
    }
  }, []);

  useEffect(() => {
    fetchLive();
    const id = setInterval(fetchLive, 1000);
    return () => clearInterval(id);
  }, [fetchLive]);

  const focus  = live?.focus   ?? {};
  const vision = live?.vision  ?? {};
  const sess   = live?.session ?? {};
  const sens   = live?.sensors ?? {};

  const score = focus.focus_score ?? 0;
  const level = focus.focus_level ?? "—";
  const bd    = focus.breakdown   ?? {};

  const mins  = sess.elapsed_minutes ?? 0;
  const hrs   = Math.floor(mins / 60);
  const remMin = Math.round(mins % 60);
  const sessionLabel = hrs > 0 ? `${hrs}h ${remMin}m` : `${Math.round(mins)}m`;

  return (
    <div style={{
      minHeight: "100vh",
      background: "#020817",
      color: "#f1f5f9",
      fontFamily: "'Inter', system-ui, sans-serif",
      padding: "24px",
    }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 28 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: "#f8fafc" }}>
            📚 StudyGuard AI
          </h1>
          <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>
            Live focus monitoring dashboard
          </p>
        </div>
        <div style={{
          background: error ? "#7f1d1d" : "#14532d",
          borderRadius: 8,
          padding: "6px 14px",
          fontSize: 12,
          fontWeight: 600,
          color: error ? "#fca5a5" : "#86efac",
        }}>
          {error ? "⚠ Offline" : "● Live"}
        </div>
      </div>

      {error && (
        <div style={{
          background: "#7f1d1d",
          border: "1px solid #991b1b",
          borderRadius: 10,
          padding: "14px 18px",
          marginBottom: 24,
          color: "#fca5a5",
          fontSize: 14,
        }}>
          {error}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "300px 1fr", gap: 20, marginBottom: 20 }}>
        <div style={{
          background: "#0f172a",
          border: "1px solid #1e293b",
          borderRadius: 16,
          padding: "24px 16px",
        }}>
          <ScoreGauge score={score} level={level} />
          <div style={{ marginTop: 20, fontSize: 13, color: "#64748b", textAlign: "center" }}>
            Session: <span style={{ color: "#94a3b8", fontWeight: 600 }}>{sessionLabel}</span>
          </div>
        </div>

        <div style={{
          background: "#0f172a",
          border: "1px solid #1e293b",
          borderRadius: 16,
          padding: "20px",
        }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#94a3b8", marginBottom: 12 }}>
            Focus Score — Last 60s
          </div>
          <ResponsiveContainer width="100%" height={190}>
            <LineChart data={history}>
              <CartesianGrid stroke="#1e293b" strokeDasharray="4 4" />
              <XAxis dataKey="time" tick={{ fontSize: 10, fill: "#475569" }} interval="preserveStartEnd" />
              <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "#475569" }} />
              <Tooltip
                contentStyle={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 8 }}
                labelStyle={{ color: "#94a3b8" }}
                itemStyle={{ color: "#a78bfa" }}
              />
              <Line type="monotone" dataKey="score" stroke="#a78bfa" strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
        gap: 12,
        marginBottom: 20,
      }}>
        <MetricCard label="Face" value={vision.face_present ? "Detected" : "Not Found"} icon="👤" ok={vision.face_present} />
        <MetricCard label="Eyes" value={vision.eyes_open ? "Open" : "Closed"} icon="👁" ok={vision.eyes_open} />
        <MetricCard label="Head" value={vision.head_focused ? "On Screen" : "Distracted"} icon="🧠" ok={vision.head_focused} />
        <MetricCard label="Noise" value={Math.round(sens.noise_level ?? 0)} unit="/100" icon="🔊" />
        <MetricCard label="Brightness" value={Math.round(sens.brightness ?? 0)} unit=" px" icon="💡" />
        <MetricCard label="CPU" value={Math.round(sens.cpu_usage ?? 0)} unit="%" icon="⚙️" />
      </div>

      <div style={{
        background: "#0f172a",
        border: "1px solid #1e293b",
        borderRadius: 16,
        padding: 20,
      }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "#94a3b8", marginBottom: 16 }}>
          Score Breakdown
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 32px" }}>
          <BreakdownBar label="Face Present (25%)"  value={bd.face_present ?? 0}     color="#6366f1" />
          <BreakdownBar label="Eyes Open (20%)"     value={bd.eyes_open ?? 0}         color="#8b5cf6" />
          <BreakdownBar label="Head Focused (20%)"  value={bd.head_focused ?? 0}      color="#a78bfa" />
          <BreakdownBar label="Brightness (10%)"    value={bd.brightness_score ?? 0}  color="#f59e0b" />
          <BreakdownBar label="Noise Quality (15%)" value={bd.noise_score ?? 0}       color="#22c55e" />
          <BreakdownBar label="Activity (10%)"      value={bd.activity_score ?? 0}    color="#06b6d4" />
        </div>
      </div>
    </div>
  );
}