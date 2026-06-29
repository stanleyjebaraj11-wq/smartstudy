"""
StudyGuard AI — Flask Backend
Run: python app.py
"""

import time
import threading
from datetime import datetime

from flask import Flask, jsonify
from flask_cors import CORS

from modules.sensor_layer      import SensorLayer
from modules.vision_engine     import VisionEngine
from modules.environment_engine import EnvironmentEngine
from modules.focus_calculator  import FocusCalculator
from modules.alert_system      import AlertSystem
from modules.firebase_service  import FirebaseService

# ── App init ────────────────────────────────────────────────────────────────
app = Flask(__name__)
CORS(app)

# ── Module init ──────────────────────────────────────────────────────────────
print("=" * 50)
print("  StudyGuard AI — Backend Starting")
print("=" * 50)

sensors     = SensorLayer()
vision      = VisionEngine()
environment = EnvironmentEngine()
calculator  = FocusCalculator()
alerts      = AlertSystem()
storage     = FirebaseService()

# ── Shared state ─────────────────────────────────────────────────────────────
_state_lock    = threading.Lock()
_latest        = {}
_session_start = time.time()

SAVE_INTERVAL_SEC = 10   # persist a reading every N seconds
_last_save = time.time()


def _ai_pipeline():
    """Background thread: read sensors → run AI → update shared state."""
    global _last_save
    sensors.start()

    while True:
        frame       = sensors.get_frame()
        sensor_data = sensors.get_sensor_data()

        vision.process_frame(frame)
        vision_result = vision.get_result()
        env_result    = environment.process(sensor_data)
        focus_result  = calculator.compute(vision_result, env_result)

        session_seconds = time.time() - _session_start
        session_minutes = session_seconds / 60.0

        alert_result = alerts.check_and_alert(
            focus_result["focus_score"], session_minutes
        )

        payload = {
            "focus":       focus_result,
            "vision":      vision_result,
            "environment": env_result,
            "sensors":     sensor_data,
            "session": {
                "elapsed_seconds": round(session_seconds),
                "elapsed_minutes": round(session_minutes, 2),
            },
            "alert":       alert_result,
            "updated_at":  datetime.utcnow().isoformat(),
        }

        with _state_lock:
            _latest.update(payload)

        # Persist periodically
        if time.time() - _last_save >= SAVE_INTERVAL_SEC:
            storage.save_reading({
                "focus_score": focus_result["focus_score"],
                "focus_level": focus_result["focus_level"],
                **env_result,
                **{k: v for k, v in vision_result.items() if not isinstance(v, bool)},
                "session_minutes": round(session_minutes, 2),
            })
            _last_save = time.time()

        time.sleep(1)  # 1-second polling cycle


# Start AI thread
_pipeline_thread = threading.Thread(target=_ai_pipeline, daemon=True)
_pipeline_thread.start()
print("[OK] AI processing pipeline started.")


# ── Routes ────────────────────────────────────────────────────────────────────

@app.route("/api/live", methods=["GET"])
def live():
    """Live focus score and all sensor data."""
    with _state_lock:
        data = dict(_latest)
    if not data:
        return jsonify({"error": "Pipeline not ready yet"}), 503
    return jsonify(data)


@app.route("/api/history", methods=["GET"])
def history():
    """Last 60 stored readings for charts."""
    records = storage.get_last_n_readings(60)
    return jsonify({"readings": records, "count": len(records)})


@app.route("/api/summary", methods=["GET"])
def summary():
    """Today's summary statistics."""
    records = storage.get_today_readings()
    if not records:
        return jsonify({"message": "No data yet for today.", "records": 0})

    scores = [r["focus_score"] for r in records if "focus_score" in r]
    if not scores:
        return jsonify({"message": "No focus scores yet.", "records": len(records)})

    avg_score   = round(sum(scores) / len(scores), 2)
    peak_score  = round(max(scores), 2)
    low_score   = round(min(scores), 2)

    high_focus  = sum(1 for s in scores if s >= 80)
    medium_focus = sum(1 for s in scores if 55 <= s < 80)
    low_focus   = sum(1 for s in scores if s < 55)

    return jsonify({
        "date":          datetime.utcnow().date().isoformat(),
        "total_readings": len(records),
        "avg_focus":     avg_score,
        "peak_focus":    peak_score,
        "low_focus":     low_score,
        "distribution": {
            "high":   high_focus,
            "medium": medium_focus,
            "low":    low_focus,
        },
        "study_minutes": round(len(records) * SAVE_INTERVAL_SEC / 60, 1),
    })


@app.route("/api/session/reset", methods=["POST"])
def reset_session():
    """Reset session timer."""
    global _session_start
    _session_start = time.time()
    return jsonify({"message": "Session reset.", "started_at": datetime.utcnow().isoformat()})


@app.route("/api/status", methods=["GET"])
def status():
    """Health check."""
    return jsonify({
        "status": "ok",
        "service": "StudyGuard AI",
        "timestamp": datetime.utcnow().isoformat(),
    })


# ── Entry point ───────────────────────────────────────────────────────────────
if __name__ == "__main__":
    print("[OK] Flask server starting on http://localhost:5000")
    app.run(host="0.0.0.0", port=5000, debug=False, use_reloader=False)
