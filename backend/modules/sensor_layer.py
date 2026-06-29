"""
Module 1: IoT Sensor Layer
Simulates Camera, Microphone, and System Activity IoT nodes.
"""

import cv2
import numpy as np
import psutil
import threading
import time

try:
    import pyaudio
    PYAUDIO_AVAILABLE = True
except ImportError:
    PYAUDIO_AVAILABLE = False
    print("[WARN] PyAudio not available. Noise sensor will use simulation.")


class SensorLayer:
    def __init__(self):
        self.camera = None
        self.audio_stream = None
        self.pa = None
        self.running = False

        self._frame = None
        self._noise_level = 0.0
        self._brightness = 0.0
        self._cpu_usage = 0.0
        self._battery_level = 100.0

        self._lock = threading.Lock()
        self._thread = None

        self._init_camera()
        self._init_microphone()
        print("[OK] IoT Sensor Layer running.")

    def _init_camera(self):
        for index in range(3):
            cap = cv2.VideoCapture(index)
            if cap.isOpened():
                self.camera = cap
                print(f"[OK] Camera sensor (IoT Node 1) initialized on index {index}.")
                return
        print("[WARN] No camera found. Vision engine will use blank frames.")

    def _init_microphone(self):
        if not PYAUDIO_AVAILABLE:
            return
        try:
            self.pa = pyaudio.PyAudio()
            self.audio_stream = self.pa.open(
                format=pyaudio.paInt16,
                channels=1,
                rate=44100,
                input=True,
                frames_per_buffer=1024,
            )
            print("[OK] Microphone sensor (IoT Node 2) initialized.")
        except Exception as e:
            print(f"[WARN] Microphone init failed: {e}. Using noise simulation.")
            self.audio_stream = None

    def _read_noise(self):
        if self.audio_stream:
            try:
                data = self.audio_stream.read(1024, exception_on_overflow=False)
                audio_data = np.frombuffer(data, dtype=np.int16).astype(np.float32)
                rms = np.sqrt(np.mean(audio_data ** 2))
                # Normalize to 0–100
                return min(100.0, (rms / 3000.0) * 100.0)
            except Exception:
                pass
        # Simulate low ambient noise
        return float(np.random.uniform(5, 20))

    def _read_brightness(self, frame):
        if frame is None:
            return float(np.random.uniform(40, 70))
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        return float(np.mean(gray))

    def _read_system(self):
        cpu = psutil.cpu_percent(interval=None)
        battery = psutil.sensors_battery()
        bat_pct = battery.percent if battery else 100.0
        return cpu, bat_pct

    def _loop(self):
        while self.running:
            frame = None
            if self.camera and self.camera.isOpened():
                ret, f = self.camera.read()
                if ret:
                    frame = f

            noise = self._read_noise()
            brightness = self._read_brightness(frame)
            cpu, battery = self._read_system()

            with self._lock:
                self._frame = frame
                self._noise_level = noise
                self._brightness = brightness
                self._cpu_usage = cpu
                self._battery_level = battery

            time.sleep(0.05)  # ~20 fps

    def start(self):
        self.running = True
        self._thread = threading.Thread(target=self._loop, daemon=True)
        self._thread.start()

    def stop(self):
        self.running = False
        if self.audio_stream:
            self.audio_stream.stop_stream()
            self.audio_stream.close()
        if self.pa:
            self.pa.terminate()
        if self.camera:
            self.camera.release()

    def get_frame(self):
        with self._lock:
            return self._frame.copy() if self._frame is not None else None

    def get_sensor_data(self):
        with self._lock:
            return {
                "noise_level": round(self._noise_level, 2),
                "brightness": round(self._brightness, 2),
                "cpu_usage": round(self._cpu_usage, 2),
                "battery_level": round(self._battery_level, 2),
            }
