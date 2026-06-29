"""
Module 4: Focus Score Calculator
Combines vision and environment signals into a single 0–100 focus score.

Weights (must sum to 1.0):
  Face Present  : 0.25
  Eyes Open     : 0.20
  Head Focused  : 0.20
  Brightness    : 0.10
  Noise         : 0.15
  Activity      : 0.10
"""

from collections import deque

WEIGHTS = {
    "face_present":  0.25,
    "eyes_open":     0.20,
    "head_focused":  0.20,
    "brightness":    0.10,
    "noise":         0.15,
    "activity":      0.10,
}

SMOOTHING_WINDOW = 10   # rolling average over last N readings


class FocusCalculator:
    def __init__(self):
        self._history = deque(maxlen=SMOOTHING_WINDOW)

    def _raw_score(self, vision: dict, env: dict) -> float:
        face    = 100.0 if vision.get("face_present") else 0.0
        eyes    = 100.0 if vision.get("eyes_open")    else 0.0
        head    = 100.0 if vision.get("head_focused")  else 0.0
        bright  = env.get("brightness_score", 50.0)
        noise   = env.get("noise_score", 50.0)
        activity = env.get("activity_score", 50.0)

        score = (
            face     * WEIGHTS["face_present"] +
            eyes     * WEIGHTS["eyes_open"]    +
            head     * WEIGHTS["head_focused"] +
            bright   * WEIGHTS["brightness"]   +
            noise    * WEIGHTS["noise"]        +
            activity * WEIGHTS["activity"]
        )
        return round(score, 2)

    def compute(self, vision: dict, env: dict) -> dict:
        raw = self._raw_score(vision, env)
        self._history.append(raw)
        smoothed = round(sum(self._history) / len(self._history), 2)

        level = self._level(smoothed)

        return {
            "focus_score":   smoothed,
            "raw_score":     raw,
            "focus_level":   level,
            "breakdown": {
                "face_present":     100.0 if vision.get("face_present") else 0.0,
                "eyes_open":        100.0 if vision.get("eyes_open")    else 0.0,
                "head_focused":     100.0 if vision.get("head_focused")  else 0.0,
                "brightness_score": env.get("brightness_score", 0),
                "noise_score":      env.get("noise_score", 0),
                "activity_score":   env.get("activity_score", 0),
            },
            "weights": WEIGHTS,
        }

    @staticmethod
    def _level(score: float) -> str:
        if score >= 80:
            return "High"
        if score >= 55:
            return "Medium"
        if score >= 30:
            return "Low"
        return "Very Low"
