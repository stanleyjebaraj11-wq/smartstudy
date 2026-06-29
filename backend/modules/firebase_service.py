"""
Module 6: Firebase / Local Storage Service
Saves session readings to Firestore if configured, otherwise to a local JSON file.
"""

import json
import os
import time
from datetime import datetime

LOCAL_FILE = os.path.join(os.path.dirname(__file__), "..", "study_sessions.json")
FIREBASE_KEY_PATH = os.path.join(os.path.dirname(__file__), "..", "firebase_key.json")

try:
    import firebase_admin
    from firebase_admin import credentials, firestore

    if os.path.exists(FIREBASE_KEY_PATH):
        cred = credentials.Certificate(FIREBASE_KEY_PATH)
        firebase_admin.initialize_app(cred)
        _db = firestore.client()
        FIREBASE_ENABLED = True
        print("[OK] Firebase Firestore connected.")
    else:
        _db = None
        FIREBASE_ENABLED = False
        print("[INFO] firebase_key.json not found. Using local JSON storage.")
except Exception as e:
    _db = None
    FIREBASE_ENABLED = False
    print(f"[INFO] Firebase not initialised ({e}). Using local JSON storage.")


def _load_local() -> list:
    if os.path.exists(LOCAL_FILE):
        try:
            with open(LOCAL_FILE, "r") as f:
                return json.load(f)
        except (json.JSONDecodeError, IOError):
            return []
    return []


def _save_local(records: list) -> None:
    try:
        with open(LOCAL_FILE, "w") as f:
            json.dump(records, f, indent=2)
    except IOError as e:
        print(f"[ERR] Could not write local file: {e}")


class FirebaseService:
    def save_reading(self, reading: dict) -> None:
        """Persist a single focus reading."""
        reading["timestamp"] = datetime.utcnow().isoformat()

        if FIREBASE_ENABLED and _db:
            try:
                _db.collection("study_sessions").add(reading)
                return
            except Exception as e:
                print(f"[ERR] Firestore write failed: {e}")

        # Fallback: local JSON
        records = _load_local()
        records.append(reading)
        # Keep last 10 000 readings
        if len(records) > 10_000:
            records = records[-10_000:]
        _save_local(records)

    def get_today_readings(self) -> list:
        """Return all readings recorded today (UTC date)."""
        today = datetime.utcnow().date().isoformat()

        if FIREBASE_ENABLED and _db:
            try:
                docs = (
                    _db.collection("study_sessions")
                    .where("timestamp", ">=", today)
                    .stream()
                )
                return [d.to_dict() for d in docs]
            except Exception as e:
                print(f"[ERR] Firestore read failed: {e}")

        records = _load_local()
        return [r for r in records if r.get("timestamp", "").startswith(today)]

    def get_last_n_readings(self, n: int = 60) -> list:
        """Return the last N readings regardless of date."""
        if FIREBASE_ENABLED and _db:
            try:
                docs = (
                    _db.collection("study_sessions")
                    .order_by("timestamp", direction=firestore.Query.DESCENDING)
                    .limit(n)
                    .stream()
                )
                return list(reversed([d.to_dict() for d in docs]))
            except Exception as e:
                print(f"[ERR] Firestore read failed: {e}")

        records = _load_local()
        return records[-n:]
