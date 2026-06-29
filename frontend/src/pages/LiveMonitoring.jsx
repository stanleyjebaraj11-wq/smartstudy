import { useState, useEffect } from "react";

const API = "http://localhost:5000/api";

function StatCard({ label, value, unit, icon, color }) {
  return (
    <div className="bg-slate-800 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-2">
        <span>{icon}</span>
        <span className="text-slate-400 text-xs">{label}</span>
      </div>
      <div className="flex items-baseline gap-1">
        <span className="text-2xl font-bold" style={{ color }}>{value}</span>
        {unit && <span className="text-slate-400 text-sm">{unit}</span>}
      </div>
    </div>
  );
}

export default function LiveMonitoring() {
  const [data, setData] = useState(null);
  const [frameUrl, setFrameUrl] = useState(null);
  const [status, setStatus] = useState(null);

  useEffect(() => {
    // Fetch system status once
    fetch(`${API}/status`).then(r => r.json()).then(setStatus).catch(() => {});
  }, []);

  useEffect(() => {
    const poll = async () => {
      try {
        const res  = await fetch(`${API}/live`);
        const json = await res.json();
        setData(json);

        // Update live camera frame
        if (json.camera_frame) {
          setFrameUrl(`data:image/jpeg;base64,${json.camera_frame}`);
        }
      } catch { /* ignore */ }
    };
    poll();
    const iv = setInterval(poll, 2000);
    return () => clearInterval(iv);
  }, []);

  const ear = data?.ear_score ?? 0;
  const earColor = ear < 0.22 ? "#ef4444" : ear < 0.27 ? "#f59e0b" : "#22c55e";

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">📡 Live Monitoring</h1>
        <p className="text-slate-400 text-sm">Real-time IoT sensor feed & AI analysis</p>
      </div>

      <div className="grid grid-cols-12 gap-6">

        {/* Camera feed */}
        <div className="col-span-12 lg:col-span-7 bg-slate-900 rounded-2xl p-4 border border-slate-800">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-medium text-slate-400">📷 IoT CAMERA NODE (Live Feed)</h2>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse"/>
              <span className="text-xs text-red-400">LIVE</span>
            </div>
          </div>

          <div className="relative bg-slate-800 rounded-xl overflow-hidden" style={{ aspectRatio: "4/3" }}>
            {frameUrl ? (
              <img src={frameUrl} alt="Live camera" className="w-full h-full object-cover" />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-500">
                <span className="text-6xl mb-3">📷</span>
                <p className="text-sm">Connecting to camera...</p>
                <p className="text-xs mt-1 text-slate-600">Make sure backend is running</p>
              </div>
            )}

            {/* Overlay: EAR */}
            {data && (
              <div className="absolute bottom-3 left-3 right-3 flex gap-2 flex-wrap">
                <div className="bg-black/70 rounded-lg px-3 py-1.5 text-xs flex items-center gap-2">
                  <span>👁️ EAR:</span>
                  <span style={{ color: earColor }} className="font-bold">{ear}</span>
                  {data.drowsy && <span className="text-red-400 font-bold">⚠️ DROWSY</span>}
                </div>
                <div className="bg-black/70 rounded-lg px-3 py-1.5 text-xs flex items-center gap-2">
                  <span>👤 Face:</span>
                  <span className={data.face_present ? "text-green-400" : "text-red-400"}>
                    {data.face_present ? "Detected ✓" : "Not Found ✗"}
                  </span>
                </div>
                {data.distracted && (
                  <div className="bg-orange-900/80 rounded-lg px-3 py-1.5 text-xs text-orange-400 font-bold">
                    ⚠️ DISTRACTED — Turn to screen!
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right panel: sensor stats */}
        <div className="col-span-12 lg:col-span-5 space-y-4">

          {/* Sensor Status */}
          <div className="bg-slate-900 rounded-2xl p-5 border border-slate-800">
            <h2 className="text-sm font-medium text-slate-400 mb-3">IoT SENSOR NODES</h2>
            <div className="space-y-2">
              {[
                { label: "Camera Node",      active: status?.camera,     icon: "📷" },
                { label: "Microphone Node",  active: status?.microphone, icon: "🎙️" },
                { label: "AI Engine",        active: status?.mediapipe,  icon: "🧠" },
                { label: "Firebase Storage", active: status?.firebase,   icon: "🔥" },
              ].map((s, i) => (
                <div key={i} className="flex items-center justify-between bg-slate-800 rounded-xl px-4 py-2.5">
                  <div className="flex items-center gap-2 text-sm">
                    <span>{s.icon}</span>
                    <span className="text-slate-300">{s.label}</span>
                  </div>
                  <div className={`flex items-center gap-1.5 text-xs font-medium ${
                    s.active ? "text-green-400" : "text-yellow-400"
                  }`}>
                    <div className={`w-1.5 h-1.5 rounded-full ${s.active ? "bg-green-400" : "bg-yellow-400"}`}/>
                    {s.active ? "Active" : "Simulated"}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Live stats grid */}
          <div className="grid grid-cols-2 gap-3">
            <StatCard label="Eye Aspect Ratio"  icon="👁️"
              value={ear} color={earColor} />
            <StatCard label="Brightness"         icon="💡"
              value={data?.brightness_score ?? 0} unit="%" color="#f59e0b" />
            <StatCard label="Noise Level"        icon="🔊"
              value={data?.noise_db ?? 0} unit="dB" color="#8b5cf6" />
            <StatCard label="CPU Usage"          icon="💻"
              value={data?.cpu_usage ?? 0} unit="%" color="#06b6d4" />
            <StatCard label="Battery"            icon="🔋"
              value={data?.battery_percent ?? 100} unit="%" color="#22c55e" />
            <StatCard label="Focus Score"        icon="📊"
              value={data?.focus_score ?? 0} unit="/100" color="#3b82f6" />
          </div>

          {/* Head pose */}
          <div className="bg-slate-900 rounded-2xl p-5 border border-slate-800">
            <h2 className="text-sm font-medium text-slate-400 mb-3">🧭 HEAD POSE ESTIMATION</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs text-slate-500 mb-1">Yaw (Left/Right)</div>
                <div className={`text-xl font-bold ${Math.abs(data?.head_yaw ?? 0) > 20 ? "text-red-400" : "text-green-400"}`}>
                  {data?.head_yaw ?? 0}°
                </div>
                <div className="text-xs text-slate-600">Threshold: ±20°</div>
              </div>
              <div>
                <div className="text-xs text-slate-500 mb-1">Pitch (Up/Down)</div>
                <div className={`text-xl font-bold ${Math.abs(data?.head_pitch ?? 0) > 20 ? "text-red-400" : "text-green-400"}`}>
                  {data?.head_pitch ?? 0}°
                </div>
                <div className="text-xs text-slate-600">Threshold: ±20°</div>
              </div>
            </div>
            <div className={`mt-3 text-center text-sm font-semibold py-2 rounded-lg ${
              data?.distracted
                ? "bg-red-900/30 text-red-400 border border-red-800"
                : "bg-green-900/30 text-green-400 border border-green-800"
            }`}>
              {data?.distracted ? "⚠️ Looking Away from Screen" : "✅ Focused on Screen"}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
