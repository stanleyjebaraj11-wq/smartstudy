import { useState, useEffect, useRef, useCallback } from "react";

const API = "http://localhost:5000/api";

function pad(n) { return String(n).padStart(2, "0"); }
function fmt(s) {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

const MODES = {
  pomodoro:   { label: "Pomodoro",     duration: 25 * 60, color: "#6366f1" },
  shortBreak: { label: "Short Break",  duration: 5  * 60, color: "#22c55e" },
  longBreak:  { label: "Long Break",   duration: 15 * 60, color: "#38bdf8" },
  custom:     { label: "Custom",       duration: 60 * 60, color: "#f59e0b" },
};

function Ring({ progress, color, size = 240, children }) {
  const r = (size - 20) / 2;
  const circ = 2 * Math.PI * r;
  return (
    <div style={{ position: "relative", width: size, height: size, margin: "0 auto" }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#1e293b" strokeWidth={14} />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={14}
          strokeLinecap="round" strokeDasharray={circ}
          strokeDashoffset={circ * (1 - Math.max(0, Math.min(1, progress)))}
          style={{ transition: "stroke-dashoffset 1s linear, stroke 0.4s" }} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        {children}
      </div>
    </div>
  );
}

function StatusPill({ focused, facePresent, eyesOpen }) {
  const ok = focused && facePresent && eyesOpen;
  const label = !facePresent ? "No Face Detected" : !eyesOpen ? "Eyes Closed" : !focused ? "Looking Away" : "Studying ✓";
  const color = ok ? "#22c55e" : "#ef4444";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "center", marginTop: 10 }}>
      <div style={{ width: 8, height: 8, borderRadius: "50%", background: color, boxShadow: ok ? `0 0 8px ${color}` : "none" }} />
      <span style={{ fontSize: 12, color, fontWeight: 700 }}>{label}</span>
    </div>
  );
}

function NoteCard({ note, onDelete }) {
  return (
    <div style={{ background: "#0c1929", border: "1px solid #1e293b", borderRadius: 10, padding: "12px 14px", marginBottom: 8, position: "relative" }}>
      <div style={{ fontSize: 11, color: "#475569", marginBottom: 4 }}>
        {note.time} · {fmt(note.studiedAt)} studied · Focus {Math.round(note.focusAtTime ?? 0)}%
      </div>
      <div style={{ fontSize: 13, color: "#cbd5e1", whiteSpace: "pre-wrap" }}>{note.text}</div>
      <button onClick={onDelete} style={{ position: "absolute", top: 8, right: 10, background: "none", border: "none", color: "#334155", cursor: "pointer", fontSize: 16 }}>×</button>
    </div>
  );
}

export default function StudyTimer() {
  const [mode, setMode]           = useState("pomodoro");
  const [customMin, setCustomMin] = useState(60);
  const [timeLeft, setTimeLeft]   = useState(MODES.pomodoro.duration);
  const [active, setActive]       = useState(false);       // user pressed START
  const [running, setRunning]     = useState(false);       // actually counting (face present)
  const [pomCount, setPomCount]   = useState(0);

  // AI focus data
  const [facePresent, setFacePresent]   = useState(false);
  const [eyesOpen, setEyesOpen]         = useState(false);
  const [headFocused, setHeadFocused]   = useState(false);
  const [focusScore, setFocusScore]     = useState(0);

  // Distraction tracking
  const [distractedSec, setDistractedSec] = useState(0);
  const [distractAlert, setDistractAlert] = useState(false);
  const DISTRACT_LIMIT = 30;

  // Stats
  const [studiedSec, setStudiedSec]       = useState(0);
  const [distractedTotal, setDistractedTotal] = useState(0);
  const [focusHistory, setFocusHistory]   = useState([]);   // per-second samples

  // Notes
  const [notes, setNotes]         = useState([]);
  const [noteText, setNoteText]   = useState("");

  // Session log
  const [sessionLog, setSessionLog] = useState([]);

  // Daily goal
  const [dailyGoal, setDailyGoal] = useState(2 * 3600);
  const [goalInput, setGoalInput] = useState("2");
  const [totalToday, setTotalToday] = useState(0);
  const [streak, setStreak]       = useState(0);

  const [showSettings, setShowSettings] = useState(false);
  const [notification, setNotification] = useState("");

  const intervalRef   = useRef(null);
  const focusedRef    = useRef(false);   // tracks real-time focus state for interval

  const currentDuration = mode === "custom" ? customMin * 60 : MODES[mode].duration;
  const currentColor    = MODES[mode]?.color ?? "#6366f1";
  const isBreak         = mode === "shortBreak" || mode === "longBreak";

  // Load from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("sg_timer");
    if (saved) {
      const d = JSON.parse(saved);
      const today = new Date().toDateString();
      if (d.date === today) {
        setTotalToday(d.totalToday ?? 0);
        setPomCount(d.pomCount ?? 0);
        setSessionLog(d.sessionLog ?? []);
        setNotes(d.notes ?? []);
        setStreak(d.streak ?? 0);
      } else {
        const yesterday = new Date(Date.now() - 86400000).toDateString();
        setStreak(d.date === yesterday && d.totalToday >= d.dailyGoal ? (d.streak ?? 0) + 1 : 0);
      }
      setDailyGoal(d.dailyGoal ?? 7200);
      setGoalInput(String(((d.dailyGoal ?? 7200) / 3600)));
    }
  }, []);

  const persist = useCallback((extra = {}) => {
    localStorage.setItem("sg_timer", JSON.stringify({
      date: new Date().toDateString(),
      totalToday, pomCount, sessionLog, notes, streak, dailyGoal, ...extra,
    }));
  }, [totalToday, pomCount, sessionLog, notes, streak, dailyGoal]);

  // Poll backend for AI state
  useEffect(() => {
    const id = setInterval(async () => {
      try {
        const res  = await fetch(`${API}/live`);
        const data = await res.json();
        const fp = data.vision?.face_present ?? false;
        const eo = data.vision?.eyes_open    ?? false;
        const hf = data.vision?.head_focused ?? false;
        const fs = data.focus?.focus_score   ?? 0;
        setFacePresent(fp);
        setEyesOpen(eo);
        setHeadFocused(hf);
        setFocusScore(fs);
        focusedRef.current = fp && eo && hf;
      } catch {
        focusedRef.current = false;
      }
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // Main timer tick
  useEffect(() => {
    if (!active) { clearInterval(intervalRef.current); return; }

    intervalRef.current = setInterval(() => {
      const isFocused = focusedRef.current;

      if (isFocused && !isBreak) {
        // Timer counts down only when focused
        setRunning(true);
        setDistractedSec(0);
        setDistractAlert(false);
        setTimeLeft(prev => {
          if (prev <= 1) {
            clearInterval(intervalRef.current);
            handleComplete(true);
            return 0;
          }
          return prev - 1;
        });
        setStudiedSec(s => s + 1);
        setTotalToday(t => t + 1);
        setFocusHistory(h => [...h.slice(-299), Math.round(focusScore)]);
      } else if (isBreak) {
        // Break timer always counts
        setRunning(true);
        setTimeLeft(prev => {
          if (prev <= 1) { clearInterval(intervalRef.current); handleComplete(false); return 0; }
          return prev - 1;
        });
      } else {
        // Distracted
        setRunning(false);
        setDistractedSec(prev => {
          const next = prev + 1;
          setDistractedTotal(t => t + 1);
          if (next >= DISTRACT_LIMIT) setDistractAlert(true);
          return next;
        });
      }
    }, 1000);

    return () => clearInterval(intervalRef.current);
  }, [active, isBreak]);

  function handleComplete(wasStudy) {
    beep();
    if (wasStudy) {
      const newPom = pomCount + 1;
      setPomCount(newPom);
      const entry = {
        id: Date.now(),
        mode: MODES[mode]?.label,
        studied: studiedSec,
        distracted: distractedTotal,
        avgFocus: focusHistory.length ? Math.round(focusHistory.reduce((a, b) => a + b, 0) / focusHistory.length) : 0,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setSessionLog(prev => {
        const updated = [entry, ...prev].slice(0, 20);
        persist({ sessionLog: updated, pomCount: newPom });
        return updated;
      });
      const nextMode = newPom % 4 === 0 ? "longBreak" : "shortBreak";
      notify(newPom % 4 === 0 ? "🎉 4 sessions done! Long break time." : "✅ Session done! Short break.");
      switchMode(nextMode);
    } else {
      notify("⏰ Break over! Get back to studying.");
      switchMode("pomodoro");
    }
    setStudiedSec(0);
    setDistractedTotal(0);
    setFocusHistory([]);
    setActive(false);
  }

  function beep() {
    try {
      const ctx = new AudioContext();
      [880, 1100, 1320].forEach((freq, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.connect(g); g.connect(ctx.destination);
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.2, ctx.currentTime + i * 0.15);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.15 + 0.3);
        o.start(ctx.currentTime + i * 0.15);
        o.stop(ctx.currentTime + i * 0.15 + 0.3);
      });
    } catch {}
  }

  function notify(msg) {
    setNotification(msg);
    setTimeout(() => setNotification(""), 5000);
  }

  function switchMode(m) {
    clearInterval(intervalRef.current);
    setActive(false); setRunning(false);
    setMode(m);
    setTimeLeft(m === "custom" ? customMin * 60 : MODES[m].duration);
    setDistractedSec(0); setDistractAlert(false);
  }

  function addNote() {
    if (!noteText.trim()) return;
    const note = {
      id: Date.now(),
      text: noteText.trim(),
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      studiedAt: studiedSec,
      focusAtTime: focusScore,
    };
    setNotes(prev => {
      const updated = [note, ...prev];
      persist({ notes: updated });
      return updated;
    });
    setNoteText("");
  }

  function deleteNote(id) {
    setNotes(prev => { const u = prev.filter(n => n.id !== id); persist({ notes: u }); return u; });
  }

  const goalPct  = Math.min(100, dailyGoal > 0 ? (totalToday / dailyGoal) * 100 : 0);
  const progress = timeLeft / currentDuration;
  const timerColor = distractAlert ? "#ef4444" : running ? currentColor : "#475569";
  const efficiency = studiedSec + distractedTotal > 0
    ? Math.round((studiedSec / (studiedSec + distractedTotal)) * 100) : 0;

  return (
    <div style={{ minHeight: "100vh", background: "#020817", color: "#f1f5f9", fontFamily: "'Inter', system-ui, sans-serif", padding: "24px" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>⏱ Smart Study Timer</h1>
          <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>Timer pauses automatically when you look away</p>
        </div>
        <button onClick={() => setShowSettings(s => !s)}
          style={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, color: "#94a3b8", padding: "8px 16px", cursor: "pointer", fontSize: 13 }}>
          ⚙️ Settings
        </button>
      </div>

      {/* Notification */}
      {notification && (
        <div style={{ background: "#1e3a5f", border: "1px solid #1d4ed8", borderRadius: 10, padding: "12px 18px", marginBottom: 16, color: "#93c5fd", fontSize: 14, fontWeight: 600 }}>
          {notification}
        </div>
      )}

      {/* Distraction alert */}
      {distractAlert && active && (
        <div style={{ background: "#7f1d1d", border: "1px solid #991b1b", borderRadius: 10, padding: "12px 18px", marginBottom: 16, color: "#fca5a5", fontSize: 14, fontWeight: 600 }}>
          ⚠️ You've been distracted for {distractedSec}s! Timer is paused. Please focus on your screen.
        </div>
      )}

      {/* Settings panel */}
      {showSettings && (
        <div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 14, padding: 20, marginBottom: 20 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
            <div>
              <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8, textTransform: "uppercase", letterSpacing: 1 }}>Daily Goal (hours)</div>
              <div style={{ display: "flex", gap: 8 }}>
                <input type="number" value={goalInput} min="0.5" max="12" step="0.5"
                  onChange={e => setGoalInput(e.target.value)}
                  style={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, color: "#f1f5f9", padding: "8px 12px", fontSize: 15, width: 70 }} />
                <button onClick={() => { const g = Math.round(parseFloat(goalInput) * 3600); setDailyGoal(g); persist({ dailyGoal: g }); setShowSettings(false); }}
                  style={{ background: "#6366f1", border: "none", borderRadius: 8, color: "#fff", padding: "8px 14px", cursor: "pointer", fontWeight: 700, fontSize: 13 }}>
                  Save
                </button>
              </div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8, textTransform: "uppercase", letterSpacing: 1 }}>Custom Timer (minutes)</div>
              <input type="number" value={customMin} min="1" max="180"
                onChange={e => { setCustomMin(Number(e.target.value)); if (mode === "custom") setTimeLeft(Number(e.target.value) * 60); }}
                style={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, color: "#f1f5f9", padding: "8px 12px", fontSize: 15, width: 70 }} />
            </div>
          </div>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 360px", gap: 20 }}>
        {/* Left: Timer + Notes */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Timer card */}
          <div style={{ background: "#0f172a", border: `1px solid ${distractAlert && active ? "#991b1b" : "#1e293b"}`, borderRadius: 16, padding: "24px" }}>
            {/* Mode tabs */}
            <div style={{ display: "flex", gap: 8, marginBottom: 24, flexWrap: "wrap" }}>
              {Object.entries(MODES).map(([key, m]) => (
                <button key={key} onClick={() => switchMode(key)} style={{
                  background: mode === key ? m.color + "22" : "#1e293b",
                  border: `1px solid ${mode === key ? m.color : "#334155"}`,
                  borderRadius: 8, color: mode === key ? m.color : "#64748b",
                  padding: "6px 14px", cursor: "pointer", fontSize: 12, fontWeight: 700,
                }}>
                  {m.label}
                </button>
              ))}
            </div>

            {/* Ring */}
            <Ring progress={progress} color={timerColor} size={240}>
              <div style={{ fontSize: 46, fontWeight: 800, color: timerColor, fontVariantNumeric: "tabular-nums" }}>
                {fmt(timeLeft)}
              </div>
              <div style={{ fontSize: 11, color: "#475569", marginTop: 2 }}>
                {active ? (running ? "counting..." : "paused — focus!") : "ready"}
              </div>
              {active && !isBreak && (
                <div style={{ fontSize: 11, color: "#64748b", marginTop: 4 }}>
                  Studied: <span style={{ color: "#a78bfa", fontWeight: 700 }}>{fmt(studiedSec)}</span>
                </div>
              )}
            </Ring>

            {/* AI Status */}
            <StatusPill focused={headFocused} facePresent={facePresent} eyesOpen={eyesOpen} />

            {/* Distraction bar */}
            {active && !isBreak && distractedSec > 0 && (
              <div style={{ marginTop: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#64748b", marginBottom: 4 }}>
                  <span>Distracted</span><span>{distractedSec}s / {DISTRACT_LIMIT}s</span>
                </div>
                <div style={{ background: "#1e293b", borderRadius: 6, height: 6 }}>
                  <div style={{ width: `${(distractedSec / DISTRACT_LIMIT) * 100}%`, height: "100%", background: "#ef4444", borderRadius: 6, transition: "width 1s linear" }} />
                </div>
              </div>
            )}

            {/* Controls */}
            <div style={{ display: "flex", gap: 12, justifyContent: "center", marginTop: 24 }}>
              <button onClick={() => { clearInterval(intervalRef.current); setActive(false); setRunning(false); setTimeLeft(currentDuration); setStudiedSec(0); setDistractedTotal(0); setDistractedSec(0); setDistractAlert(false); setFocusHistory([]); }}
                style={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 10, color: "#64748b", width: 48, height: 48, cursor: "pointer", fontSize: 20 }}>
                ↺
              </button>
              <button onClick={() => { if (timeLeft === 0) { setTimeLeft(currentDuration); setStudiedSec(0); } setActive(a => !a); }}
                style={{ background: active ? "#dc2626" : currentColor, border: "none", borderRadius: 10, color: "#fff", fontWeight: 800, width: 130, height: 48, cursor: "pointer", fontSize: 15, letterSpacing: 1 }}>
                {active ? "⏸ STOP" : timeLeft === 0 ? "↺ RESTART" : "▶ START"}
              </button>
              <button onClick={() => switchMode(isBreak ? "pomodoro" : "shortBreak")}
                style={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 10, color: "#64748b", width: 48, height: 48, cursor: "pointer", fontSize: 20 }}>
                ⏭
              </button>
            </div>

            {/* Pomodoro dots */}
            <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 16 }}>
              {[0,1,2,3].map(i => (
                <div key={i} style={{ width: 10, height: 10, borderRadius: "50%", background: i < (pomCount % 4) ? "#6366f1" : "#1e293b", border: "1px solid #334155" }} />
              ))}
            </div>
            <div style={{ textAlign: "center", fontSize: 11, color: "#475569", marginTop: 6 }}>
              {pomCount} pomodoros today · {streak}🔥 day streak
            </div>
          </div>

          {/* Notes */}
          <div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 16, padding: "20px" }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#94a3b8", marginBottom: 12 }}>📝 Session Notes</div>
            <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
              <textarea
                value={noteText}
                onChange={e => setNoteText(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && e.ctrlKey) addNote(); }}
                placeholder="Write a note about what you're studying... (Ctrl+Enter to save)"
                rows={2}
                style={{ flex: 1, background: "#1e293b", border: "1px solid #334155", borderRadius: 8, color: "#f1f5f9", padding: "10px 12px", fontSize: 13, resize: "vertical", fontFamily: "inherit" }}
              />
              <button onClick={addNote}
                style={{ background: "#6366f1", border: "none", borderRadius: 8, color: "#fff", padding: "0 16px", cursor: "pointer", fontWeight: 700, fontSize: 13, alignSelf: "stretch" }}>
                Add
              </button>
            </div>
            <div style={{ maxHeight: 250, overflowY: "auto" }}>
              {notes.length === 0
                ? <div style={{ color: "#334155", fontSize: 13, textAlign: "center", padding: "16px 0" }}>No notes yet. Add one above!</div>
                : notes.map(n => <NoteCard key={n.id} note={n} onDelete={() => deleteNote(n.id)} />)
              }
            </div>
          </div>
        </div>

        {/* Right panel */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {/* Live focus */}
          <div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 14, padding: "18px" }}>
            <div style={{ fontSize: 11, color: "#64748b", textTransform: "uppercase", letterSpacing: 1, marginBottom: 12 }}>Live AI Focus</div>
            <div style={{ fontSize: 42, fontWeight: 800, color: focusScore >= 70 ? "#22c55e" : focusScore >= 40 ? "#f59e0b" : "#ef4444", textAlign: "center" }}>
              {Math.round(focusScore)}%
            </div>
            <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 6 }}>
              {[
                { label: "Face", ok: facePresent, icon: "👤" },
                { label: "Eyes Open", ok: eyesOpen, icon: "👁" },
                { label: "Head Focused", ok: headFocused, icon: "🧠" },
              ].map(({ label, ok, icon }) => (
                <div key={label} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
                  <span>{icon}</span>
                  <span style={{ color: "#64748b", flex: 1 }}>{label}</span>
                  <span style={{ color: ok ? "#22c55e" : "#ef4444", fontWeight: 700 }}>{ok ? "✓" : "✗"}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Session stats */}
          <div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 14, padding: "18px" }}>
            <div style={{ fontSize: 11, color: "#64748b", textTransform: "uppercase", letterSpacing: 1, marginBottom: 12 }}>This Session</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {[
                { label: "Studied", value: fmt(studiedSec), color: "#a78bfa" },
                { label: "Distracted", value: fmt(distractedTotal), color: "#ef4444" },
                { label: "Efficiency", value: `${efficiency}%`, color: efficiency >= 70 ? "#22c55e" : "#f59e0b" },
                { label: "Avg Focus", value: `${focusHistory.length ? Math.round(focusHistory.reduce((a,b)=>a+b,0)/focusHistory.length) : 0}%`, color: "#38bdf8" },
              ].map(({ label, value, color }) => (
                <div key={label} style={{ background: "#020817", borderRadius: 10, padding: "10px 12px" }}>
                  <div style={{ fontSize: 18, fontWeight: 800, color }}>{value}</div>
                  <div style={{ fontSize: 10, color: "#475569", marginTop: 2 }}>{label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Daily goal */}
          <div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 14, padding: "18px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10, fontSize: 12 }}>
              <span style={{ color: "#64748b", textTransform: "uppercase", letterSpacing: 1 }}>Daily Goal</span>
              <span style={{ color: goalPct >= 100 ? "#22c55e" : "#a78bfa", fontWeight: 700 }}>{Math.round(goalPct)}%</span>
            </div>
            <div style={{ background: "#1e293b", borderRadius: 8, height: 10, overflow: "hidden" }}>
              <div style={{ width: `${goalPct}%`, height: "100%", background: goalPct >= 100 ? "#22c55e" : "#6366f1", borderRadius: 8, transition: "width 1s ease" }} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6, fontSize: 11, color: "#475569" }}>
              <span>{fmt(totalToday)} studied</span>
              <span>Goal: {fmt(dailyGoal)}</span>
            </div>
            {goalPct >= 100 && <div style={{ marginTop: 8, fontSize: 13, color: "#22c55e", fontWeight: 700 }}>🎉 Daily goal achieved!</div>}
          </div>

          {/* Session history */}
          <div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 14, padding: "18px", flex: 1 }}>
            <div style={{ fontSize: 11, color: "#64748b", textTransform: "uppercase", letterSpacing: 1, marginBottom: 12 }}>Session History</div>
            {sessionLog.length === 0
              ? <div style={{ color: "#334155", fontSize: 13, textAlign: "center", padding: "16px 0" }}>No sessions yet</div>
              : sessionLog.map(s => (
                <div key={s.id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #0f172a" }}>
                  <div>
                    <div style={{ fontSize: 12, color: "#f1f5f9", fontWeight: 600 }}>{s.mode} · {s.time}</div>
                    <div style={{ fontSize: 11, color: "#475569" }}>
                      Studied {fmt(s.studied)} · Distracted {fmt(s.distracted)}
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 12, color: "#22c55e", fontWeight: 700 }}>Focus {s.avgFocus}%</div>
                  </div>
                </div>
              ))
            }
          </div>
        </div>
      </div>
    </div>
  );
}