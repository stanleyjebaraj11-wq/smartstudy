"""
Module 2: AI Vision Engine
Uses MediaPipe FaceLandmarker (Tasks API) for face presence,
eye open/closed, and head direction.
"""

import os
import threading

MODEL_PATH = os.path.join(os.path.dirname(__file__), "..", "face_landmarker.task")

try:
    import mediapipe as mp
    from mediapipe.tasks import python as mp_python
    from mediapipe.tasks.python import vision as mp_vision
    import cv2

    base_options = mp_python.BaseOptions(model_asset_path=MODEL_PATH)
    options = mp_vision.FaceLandmarkerOptions(
        base_options=base_options,
        running_mode=mp_vision.RunningMode.IMAGE,
        num_faces=1,
        min_face_detection_confidence=0.5,
        min_face_presence_confidence=0.5,
        min_tracking_confidence=0.5,
    )
    _landmarker = mp_vision.FaceLandmarker.create_from_options(options)
    MEDIAPIPE_AVAILABLE = True
    print("[OK] AI Vision Engine (MediaPipe Tasks API) initialized.")
except Exception as e:
    _landmarker = None
    MEDIAPIPE_AVAILABLE = False
    print(f"[WARN] Vision engine running in simulation mode: {e}")

LEFT_EYE_TOP, LEFT_EYE_BOTTOM, LEFT_EYE_LEFT, LEFT_EYE_RIGHT = 159, 145, 33, 133
RIGHT_EYE_TOP, RIGHT_EYE_BOTTOM, RIGHT_EYE_LEFT, RIGHT_EYE_RIGHT = 386, 374, 362, 263
NOSE_TIP, LEFT_EAR, RIGHT_EAR = 1, 234, 454
EAR_BLINK_THRESHOLD = 0.20
HEAD_TURN_THRESHOLD = 0.30


def _ear(lm, top, bottom, left, right, w, h):
    v = abs(lm[top].y * h - lm[bottom].y * h)
    hz = abs(lm[left].x * w - lm[right].x * w)
    return v / hz if hz else 0.0


class VisionEngine:
    def __init__(self):
        self._lock = threading.Lock()
        self._result = {"face_present": False, "eyes_open": False, "head_focused": False, "left_ear": 0.0, "right_ear": 0.0}

    def process_frame(self, frame):
        if frame is None or not MEDIAPIPE_AVAILABLE or _landmarker is None:
            self._simulate()
            return

        h, w = frame.shape[:2]
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
        result = _landmarker.detect(mp_image)

        if not result.face_landmarks:
            with self._lock:
                self._result = {"face_present": False, "eyes_open": False, "head_focused": False, "left_ear": 0.0, "right_ear": 0.0}
            return

        lm = result.face_landmarks[0]
        le = _ear(lm, LEFT_EYE_TOP, LEFT_EYE_BOTTOM, LEFT_EYE_LEFT, LEFT_EYE_RIGHT, w, h)
        re = _ear(lm, RIGHT_EYE_TOP, RIGHT_EYE_BOTTOM, RIGHT_EYE_LEFT, RIGHT_EYE_RIGHT, w, h)
        eyes_open = (le + re) / 2.0 > EAR_BLINK_THRESHOLD

        nose_x = lm[NOSE_TIP].x
        mid_x = (lm[LEFT_EAR].x + lm[RIGHT_EAR].x) / 2.0
        face_width = abs(lm[RIGHT_EAR].x - lm[LEFT_EAR].x)
        head_focused = abs(nose_x - mid_x) / (face_width + 1e-6) < HEAD_TURN_THRESHOLD

        with self._lock:
            self._result = {
                "face_present": True,
                "eyes_open": eyes_open,
                "head_focused": head_focused,
                "left_ear": round(le, 4),
                "right_ear": round(re, 4),
            }

    def _simulate(self):
        import random
        with self._lock:
            self._result = {
                "face_present": random.random() > 0.2,
                "eyes_open": random.random() > 0.3,
                "head_focused": random.random() > 0.25,
                "left_ear": round(random.uniform(0.15, 0.35), 4),
                "right_ear": round(random.uniform(0.15, 0.35), 4),
            }

    def get_result(self):
        with self._lock:
            return dict(self._result)