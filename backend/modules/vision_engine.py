import numpy as np
import threading

try:
    import mediapipe as mp
    import cv2
    _fm = mp.solutions.face_mesh.FaceMesh(
        max_num_faces=1,
        refine_landmarks=True,
        min_detection_confidence=0.5,
        min_tracking_confidence=0.5,
    )
    MEDIAPIPE_AVAILABLE = True
    print("[OK] AI Vision Engine (MediaPipe) initialized.")
except Exception:
    _fm = None
    MEDIAPIPE_AVAILABLE = False
    print("[WARN] Vision engine running in simulation mode.")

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
        if frame is None or not MEDIAPIPE_AVAILABLE or _fm is None:
            self._simulate()
            return
        import cv2
        h, w = frame.shape[:2]
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = _fm.process(rgb)
        if not results.multi_face_landmarks:
            with self._lock:
                self._result = {"face_present": False, "eyes_open": False, "head_focused": False, "left_ear": 0.0, "right_ear": 0.0}
            return
        lm = results.multi_face_landmarks[0].landmark
        le = _ear(lm, LEFT_EYE_TOP, LEFT_EYE_BOTTOM, LEFT_EYE_LEFT, LEFT_EYE_RIGHT, w, h)
        re = _ear(lm, RIGHT_EYE_TOP, RIGHT_EYE_BOTTOM, RIGHT_EYE_LEFT, RIGHT_EYE_RIGHT, w, h)
        eyes_open = (le + re) / 2.0 > EAR_BLINK_THRESHOLD
        nose_x = lm[NOSE_TIP].x
        mid_x = (lm[LEFT_EAR].x + lm[RIGHT_EAR].x) / 2.0
        face_width = abs(lm[RIGHT_EAR].x - lm[LEFT_EAR].x)
        head_focused = abs(nose_x - mid_x) / (face_width + 1e-6) < HEAD_TURN_THRESHOLD
        with self._lock:
            self._result = {"face_present": True, "eyes_open": eyes_open, "head_focused": head_focused, "left_ear": round(le, 4), "right_ear": round(re, 4)}

    def _simulate(self):
        import random
        with self._lock:
            self._result = {"face_present": random.random() > 0.2, "eyes_open": random.random() > 0.3, "head_focused": random.random() > 0.25, "left_ear": round(random.uniform(0.15, 0.35), 4), "right_ear": round(random.uniform(0.15, 0.35), 4)}

    def get_result(self):
        with self._lock:
            return dict(self._result)